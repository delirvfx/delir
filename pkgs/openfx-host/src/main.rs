//! Serves OpenFX plugins to the app that started this process.
//!
//! Requests come as lines of JSON on stdin, and each gets one reply on stdout, prefixed with [`REPLY_PREFIX`]
//! because plugins can also print there. Pictures come through a file that both sides keep open, and return
//! as surfaces, which the app shows without copying.
//! The process ends when stdin is closed.

mod picture;
mod surface;

use std::collections::HashMap;
use std::fs::File;
use std::io::{BufRead, Read, Seek, Write};
use std::path::PathBuf;
use std::sync::Arc;

use openfx_host::blocklist::set_state_dir;
use openfx_host::loader::{default_search_paths, load_path};
use openfx_host::plugin::{EffectPlugin, PluginFrame, PluginHost, PluginImage, PluginManifest, PluginParams, plugin};
use picture::{ChannelOrder, Padded};
use serde::{Deserialize, Serialize};
use surface::{Surface, SurfaceReference};

const REPLY_PREFIX: &str = "@openfx-host ";

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum Request {
    /// Has to be sent first
    Load {
        /// File that pictures are written into
        frames: PathBuf,
        /// Directory to remember plugins that crashed while they were loaded
        #[serde(rename = "stateDir")]
        state_dir: PathBuf,
        /// Process that shows the surfaces
        #[serde(rename = "appPid")]
        app_pid: u32,
    },
    Render(RenderRequest),
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RenderRequest {
    effect: String,
    /// Tells applied effects apart, because plugins can keep data of each
    instance: u64,
    /// Seconds from the beginning of the clip
    time: f64,
    /// Length of the clip in seconds
    duration: f64,
    framerate: f64,
    width: u32,
    height: u32,
    channel_order: ChannelOrder,
    /// Values of all parameters in the declared order
    values: Vec<f64>,
    texts: Vec<String>,
    /// Index of the surface to draw into. The app keeps reading the one of a reply until it is done with it.
    surface: u32,
}

#[derive(Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum Reply {
    Loaded { effects: Vec<PluginManifest>, errors: Vec<String> },
    Rendered { surface: SurfaceReference },
    Error { message: String },
}

struct Host {
    frames: File,
    surfaces: HashMap<u32, Surface>,
    app_pid: u32,
}

fn main() -> std::io::Result<()> {
    let mut host = None;
    for line in std::io::stdin().lock().lines() {
        let reply = match serde_json::from_str(&line?) {
            Ok(request) => handle(request, &mut host).unwrap_or_else(|message| Reply::Error { message }),
            Err(e) => Reply::Error { message: format!("Invalid request: {e}") },
        };
        let mut stdout = std::io::stdout().lock();
        writeln!(stdout, "{REPLY_PREFIX}{}", serde_json::to_string(&reply)?)?;
        stdout.flush()?;
    }
    Ok(())
}

fn handle(request: Request, host: &mut Option<Host>) -> Result<Reply, String> {
    match request {
        Request::Load { frames, state_dir, app_pid } => {
            let frames = File::open(frames).map_err(|e| e.to_string())?;
            *host = Some(Host { frames, surfaces: HashMap::new(), app_pid });
            set_state_dir(state_dir);
            let (effects, errors) = load_effects();
            Ok(Reply::Loaded { effects, errors })
        }
        Request::Render(request) => {
            let host = host.as_mut().ok_or("Plugins are not loaded")?;
            let effect = plugin(&request.effect).ok_or_else(|| format!("Missing OpenFX plugin {}", request.effect))?;
            Ok(Reply::Rendered { surface: render(&request, effect, host)? })
        }
    }
}

fn load_effects() -> (Vec<PluginManifest>, Vec<String>) {
    let (mut effects, mut errors) = (vec![], vec![]);
    for path in default_search_paths().iter().filter(|path| path.exists()) {
        let report = load_path(path);
        effects.extend(report.loaded.iter().filter_map(|e| plugin(&e.id)).map(|e| e.manifest().clone()));
        errors.extend(report.errors);
    }
    (effects, errors)
}

/// Draw the result into a surface.
fn render(request: &RenderRequest, effect: Arc<dyn EffectPlugin>, host: &mut Host) -> Result<SurfaceReference, String> {
    let RenderRequest { width, height, time, .. } = *request;
    let params = PluginParams { manifest: effect.manifest(), flat: &request.values, texts: &request.texts };
    if params.flat.len() != params.manifest.flat_len() {
        return Err(format!("The effect has {} values, but {} were given", params.manifest.flat_len(), params.flat.len()));
    }

    let mut bytes = vec![0; width as usize * height as usize * 4];
    host.frames.rewind().and_then(|_| host.frames.read_exact(&mut bytes)).map_err(|e| format!("Failed to read the picture: {e}"))?;

    let layer_size = [f64::from(width), f64::from(height)];
    // Effects such as glows draw also outside of the picture, and need the space for it
    let padding = effect.padding(&params, time, 1.0, layer_size, request.instance);
    let mut picture = Padded::from_bytes(&bytes, [width, height], padding, request.channel_order)?;
    let mut frame = PluginFrame {
        width: width + padding * 2,
        height: height + padding * 2,
        pixels: &mut picture.pixels,
        scale: 1.0,
        origin: [f64::from(padding); 2],
        layer_size,
    };
    effect.render_v2(&mut frame, &params, time, &Services(request))?;

    if host.surfaces.get(&request.surface).is_none_or(|surface| surface.size() != [width, height]) {
        host.surfaces.insert(request.surface, Surface::new([width, height], host.app_pid)?);
    }
    let surface = host.surfaces.get_mut(&request.surface).ok_or("The surface is missing")?;
    surface.draw(&picture)?;
    Ok(surface.reference())
}

/// Answers what plugins ask while they render.
struct Services<'a>(&'a RenderRequest);

impl PluginHost for Services<'_> {
    /// Pictures at other times are not supported
    fn input_at(&self, _: f64) -> Option<PluginImage> {
        None
    }
    /// Pictures of other layers are not supported
    fn layer_input(&self, _: &str, _: f64) -> Option<PluginImage> {
        None
    }
    /// Values at other times are not known, so the current ones are the closest
    fn params_at(&self, _: f64) -> Option<(Vec<f64>, Vec<String>)> {
        Some((self.0.values.clone(), self.0.texts.clone()))
    }
    fn frame_rate(&self) -> f64 {
        self.0.framerate
    }
    fn time(&self) -> f64 {
        self.0.time
    }
    fn instance_key(&self) -> u64 {
        self.0.instance
    }
    fn frame_range(&self) -> Option<(f64, f64)> {
        Some((0.0, self.0.duration))
    }
}

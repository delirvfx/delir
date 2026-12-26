//! An OpenFX (OFX 1.4) image effect host. It loads native plug-in bundles and renders with them on the CPU.
//! Neither rendering on the GPU nor interacts, which are controls that plug-ins draw by themselves, are supported.
//!
//! Based on `ofx-host` of ec-extension-ofx (<https://github.com/glumbis/ec-extension-ofx>).
//! See `LICENSE-ec-extension-ofx`.

pub mod blocklist;
pub mod clips;
pub mod effect;
pub mod ffi;
pub mod instance;
pub mod loader;
pub mod params;
pub mod plugin;
pub mod props;
pub mod suites;

/// One OFX plug-in that was registered as an effect.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LoadedEffect {
    /// The OFX identifier lower-cased
    pub id: String,
    /// Display name (the plug-in's label)
    pub name: String,
    /// The first component of the plug-in's grouping
    pub category: String,
    /// The OFX plug-in identifier
    pub ofx_id: String,
    /// The OFX context the effect runs in: `filter`, `general`, `transition` or `generator`
    pub context: String,
    /// The bundle folder (or binary) it came from
    pub bundle: String,
}

#[derive(Clone, Debug, Default)]
pub struct LoadReport {
    pub loaded: Vec<LoadedEffect>,
    pub errors: Vec<String>,
}

//! Pictures that the app can draw on the GPU without copying them.
//!
//! Each platform has a `Surface` with the same functions:
//!
//! - `new(size, app_pid)`: Create a surface that is shared with the process of the app.
//! - `size()`
//! - `reference()`: How the app finds the surface.
//! - `draw(picture)`: Draw a picture of the same size. The pixels have to be readable by the GPU when this returns.
//!
//! The surface is BGRA with 8 bits for each channel, and its colors are premultiplied.

use serde::Serialize;

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "macos")]
mod macos;
#[cfg(windows)]
mod windows;

#[cfg(target_os = "linux")]
pub use linux::Surface;
#[cfg(target_os = "macos")]
pub use macos::Surface;
#[cfg(windows)]
pub use windows::Surface;

/// Numbers of 64 bits are strings, because JavaScript can't hold them exactly
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
#[allow(dead_code, reason = "each platform creates only its own")]
pub enum SurfaceReference {
    /// Global ID of an `IOSurface`
    IoSurface { id: u32 },
    /// Handle that is already valid in the process of the app
    NtHandle { handle: String },
    /// File descriptor in this process
    DmaBuf { fd: i32, stride: u32, offset: u32, size: u32, modifier: String },
}

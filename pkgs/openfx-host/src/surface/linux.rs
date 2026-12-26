use std::ffi::{c_int, c_void};
use std::fs::{File, OpenOptions};
use std::os::fd::{AsRawFd, FromRawFd, OwnedFd};
use std::ptr::null_mut;
use std::sync::OnceLock;

use super::SurfaceReference;
use crate::picture::Padded;

/// `DRM_FORMAT_ARGB8888`, whose bytes are in the order of BGRA
const FORMAT_ARGB8888: u32 = u32::from_le_bytes(*b"AR24");
const USE_RENDERING: u32 = 1 << 2;
/// Other GPUs and drivers can read a surface without tiling
const USE_LINEAR: u32 = 1 << 4;
const TRANSFER_WRITE: u32 = 1 << 1;
const MAX_RENDER_NODES: u32 = 16;

/// Functions of libgbm, which is loaded only when it is needed because not all systems have it
struct Gbm {
    create_device: unsafe extern "C" fn(c_int) -> *mut c_void,
    device_destroy: unsafe extern "C" fn(*mut c_void),
    bo_create: unsafe extern "C" fn(*mut c_void, u32, u32, u32, u32) -> *mut c_void,
    bo_destroy: unsafe extern "C" fn(*mut c_void),
    bo_map: unsafe extern "C" fn(*mut c_void, u32, u32, u32, u32, u32, *mut u32, *mut *mut c_void) -> *mut c_void,
    bo_unmap: unsafe extern "C" fn(*mut c_void, *mut c_void),
    bo_get_fd: unsafe extern "C" fn(*mut c_void) -> c_int,
    bo_get_stride: unsafe extern "C" fn(*mut c_void) -> u32,
    bo_get_offset: unsafe extern "C" fn(*mut c_void, c_int) -> u32,
    bo_get_modifier: unsafe extern "C" fn(*mut c_void) -> u64,
}

impl Gbm {
    fn get() -> Result<&'static Gbm, String> {
        static GBM: OnceLock<Result<Gbm, String>> = OnceLock::new();
        GBM.get_or_init(|| Gbm::load().map_err(|e| format!("libgbm is not available: {e}"))).as_ref().map_err(Clone::clone)
    }

    fn load() -> Result<Gbm, libloading::Error> {
        // SAFETY: the types are the ones of `gbm.h`, and the library stays loaded
        unsafe {
            let library: &'static libloading::Library = Box::leak(Box::new(libloading::Library::new("libgbm.so.1")?));
            Ok(Gbm {
                create_device: *library.get(b"gbm_create_device\0")?,
                device_destroy: *library.get(b"gbm_device_destroy\0")?,
                bo_create: *library.get(b"gbm_bo_create\0")?,
                bo_destroy: *library.get(b"gbm_bo_destroy\0")?,
                bo_map: *library.get(b"gbm_bo_map\0")?,
                bo_unmap: *library.get(b"gbm_bo_unmap\0")?,
                bo_get_fd: *library.get(b"gbm_bo_get_fd\0")?,
                bo_get_stride: *library.get(b"gbm_bo_get_stride\0")?,
                bo_get_offset: *library.get(b"gbm_bo_get_offset\0")?,
                bo_get_modifier: *library.get(b"gbm_bo_get_modifier\0")?,
            })
        }
    }
}

/// A buffer of GBM, shared as a dma-buf
pub struct Surface {
    gbm: &'static Gbm,
    /// Has to be open as long as the device
    _node: File,
    device: *mut c_void,
    buffer: *mut c_void,
    fd: OwnedFd,
    size: [u32; 2],
}

impl Surface {
    pub fn new(size: [u32; 2], _app_pid: u32) -> Result<Surface, String> {
        let gbm = Gbm::get()?;
        (0..MAX_RENDER_NODES)
            .filter_map(|index| OpenOptions::new().read(true).write(true).open(format!("/dev/dri/renderD{}", 128 + index)).ok())
            .find_map(|node| Surface::create_on(gbm, node, size))
            .ok_or_else(|| format!("No GPU could create a surface of {}x{}", size[0], size[1]))
    }

    fn create_on(gbm: &'static Gbm, node: File, size: [u32; 2]) -> Option<Surface> {
        // SAFETY: everything created is destroyed when a later step fails
        unsafe {
            let device = (gbm.create_device)(node.as_raw_fd());
            if device.is_null() {
                return None;
            }
            let buffer = (gbm.bo_create)(device, size[0], size[1], FORMAT_ARGB8888, USE_LINEAR | USE_RENDERING);
            let fd = if buffer.is_null() { -1 } else { (gbm.bo_get_fd)(buffer) };
            if fd < 0 {
                if !buffer.is_null() {
                    (gbm.bo_destroy)(buffer);
                }
                (gbm.device_destroy)(device);
                return None;
            }
            Some(Surface { gbm, _node: node, device, buffer, fd: OwnedFd::from_raw_fd(fd), size })
        }
    }

    pub fn size(&self) -> [u32; 2] {
        self.size
    }

    pub fn reference(&self) -> SurfaceReference {
        // SAFETY: the buffer is alive as long as `self`
        unsafe {
            let stride = (self.gbm.bo_get_stride)(self.buffer);
            SurfaceReference::DmaBuf {
                fd: self.fd.as_raw_fd(),
                stride,
                offset: (self.gbm.bo_get_offset)(self.buffer, 0),
                size: stride * self.size[1],
                modifier: (self.gbm.bo_get_modifier)(self.buffer).to_string(),
            }
        }
    }

    pub fn draw(&mut self, picture: &Padded) -> Result<(), String> {
        let [width, height] = self.size;
        // SAFETY: the mapped memory has `stride` bytes for each row until it is unmapped
        unsafe {
            let (mut stride, mut mapping) = (0, null_mut());
            let memory = (self.gbm.bo_map)(self.buffer, 0, 0, width, height, TRANSFER_WRITE, &mut stride, &mut mapping);
            if memory.is_null() {
                return Err("Failed to map the surface".into());
            }
            let bytes = std::slice::from_raw_parts_mut(memory.cast::<u8>(), stride as usize * (height as usize - 1) + width as usize * 4);
            picture.write_bgra(bytes, stride as usize);
            // Drivers make later reads wait for this write, also the ones by other processes
            (self.gbm.bo_unmap)(self.buffer, mapping);
        }
        Ok(())
    }
}

impl Drop for Surface {
    fn drop(&mut self) {
        // SAFETY: nothing uses them after this
        unsafe {
            (self.gbm.bo_destroy)(self.buffer);
            (self.gbm.device_destroy)(self.device);
        }
    }
}

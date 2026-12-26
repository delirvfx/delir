use std::ffi::{c_int, c_void};
use std::ptr::{null, null_mut};

use super::SurfaceReference;
use crate::picture::Padded;

type CFRef = *const c_void;

#[link(name = "CoreFoundation", kind = "framework")]
unsafe extern "C" {
    static kCFTypeDictionaryKeyCallBacks: c_void;
    static kCFTypeDictionaryValueCallBacks: c_void;
    static kCFBooleanTrue: CFRef;
    fn CFDictionaryCreate(allocator: CFRef, keys: *const CFRef, values: *const CFRef, count: isize, key_callbacks: CFRef, value_callbacks: CFRef) -> CFRef;
    fn CFNumberCreate(allocator: CFRef, kind: isize, value: *const c_void) -> CFRef;
    fn CFRelease(object: CFRef);
}

#[link(name = "IOSurface", kind = "framework")]
unsafe extern "C" {
    static kIOSurfaceWidth: CFRef;
    static kIOSurfaceHeight: CFRef;
    static kIOSurfaceBytesPerElement: CFRef;
    static kIOSurfacePixelFormat: CFRef;
    static kIOSurfaceIsGlobal: CFRef;
    fn IOSurfaceCreate(properties: CFRef) -> CFRef;
    fn IOSurfaceGetID(surface: CFRef) -> u32;
    fn IOSurfaceLock(surface: CFRef, options: u32, seed: *mut u32) -> c_int;
    fn IOSurfaceUnlock(surface: CFRef, options: u32, seed: *mut u32) -> c_int;
    fn IOSurfaceGetBaseAddress(surface: CFRef) -> *mut c_void;
    fn IOSurfaceGetBytesPerRow(surface: CFRef) -> usize;
}

const CF_NUMBER_INT: isize = 9;

/// An `IOSurface`
pub struct Surface {
    surface: CFRef,
    size: [u32; 2],
}

impl Surface {
    pub fn new(size: [u32; 2], _app_pid: u32) -> Result<Surface, String> {
        let number = |value: u32| unsafe { CFNumberCreate(null(), CF_NUMBER_INT, (&raw const value).cast()) };
        let numbers = [size[0], size[1], 4, u32::from_be_bytes(*b"BGRA")].map(number);
        // SAFETY: the dictionary retains its values, so the numbers can be released after it is created
        let surface = unsafe {
            // Other processes find the surface by its ID only when it is global
            let keys = [kIOSurfaceWidth, kIOSurfaceHeight, kIOSurfaceBytesPerElement, kIOSurfacePixelFormat, kIOSurfaceIsGlobal];
            let values = [numbers[0], numbers[1], numbers[2], numbers[3], kCFBooleanTrue];
            let properties = CFDictionaryCreate(
                null(),
                keys.as_ptr(),
                values.as_ptr(),
                keys.len() as isize,
                &raw const kCFTypeDictionaryKeyCallBacks,
                &raw const kCFTypeDictionaryValueCallBacks,
            );
            let surface = IOSurfaceCreate(properties);
            CFRelease(properties);
            for number in numbers {
                CFRelease(number);
            }
            surface
        };
        if surface.is_null() { Err(format!("Failed to create a surface of {}x{}", size[0], size[1])) } else { Ok(Surface { surface, size }) }
    }

    pub fn size(&self) -> [u32; 2] {
        self.size
    }

    pub fn reference(&self) -> SurfaceReference {
        // SAFETY: the surface is alive as long as `self`
        SurfaceReference::IoSurface { id: unsafe { IOSurfaceGetID(self.surface) } }
    }

    pub fn draw(&mut self, picture: &Padded) -> Result<(), String> {
        // SAFETY: the memory has `row_bytes` for each row, and nothing else writes while it is locked
        unsafe {
            if IOSurfaceLock(self.surface, 0, null_mut()) != 0 {
                return Err("Failed to lock the surface".into());
            }
            let row_bytes = IOSurfaceGetBytesPerRow(self.surface);
            let memory = IOSurfaceGetBaseAddress(self.surface).cast::<u8>();
            picture.write_bgra(std::slice::from_raw_parts_mut(memory, row_bytes * self.size[1] as usize), row_bytes);
            IOSurfaceUnlock(self.surface, 0, null_mut());
        }
        Ok(())
    }
}

impl Drop for Surface {
    fn drop(&mut self) {
        // SAFETY: this owns the reference that was returned on creation
        unsafe { CFRelease(self.surface) }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::picture::ChannelOrder;

    #[test]
    fn draws_into_the_surface() {
        let size = [5, 3];
        let bytes: Vec<u8> = (0..5 * 3 * 4).collect();
        let mut surface = Surface::new(size, std::process::id()).unwrap();
        surface.draw(&Padded::from_bytes(&bytes, size, 2, ChannelOrder::Bgra).unwrap()).unwrap();
        // SAFETY: nothing draws into the surface meanwhile
        unsafe {
            let row_bytes = IOSurfaceGetBytesPerRow(surface.surface);
            let memory = IOSurfaceGetBaseAddress(surface.surface).cast::<u8>();
            for (y, row) in bytes.chunks_exact(5 * 4).enumerate() {
                assert_eq!(std::slice::from_raw_parts(memory.add(y * row_bytes), 5 * 4), row);
            }
        }
    }
}

//! - `openIOSurface(id: number): Buffer | null`: The buffer has a pointer to the surface.
//! - `closeIOSurface(surface: Buffer): void`

use std::ffi::{CStr, c_void};
use std::ptr::null_mut;

use crate::node::{Callback, Env, Info, Value, arguments, integer, null};

type Surface = *const c_void;

unsafe extern "C" {
    fn napi_get_buffer_info(env: Env, value: Value, data: *mut *mut c_void, length: *mut usize) -> i32;
    fn napi_create_buffer_copy(env: Env, length: usize, data: *const c_void, copied: *mut *mut c_void, result: *mut Value) -> i32;
}

#[link(name = "IOSurface", kind = "framework")]
unsafe extern "C" {
    fn IOSurfaceLookup(id: u32) -> Surface;
}

#[link(name = "CoreFoundation", kind = "framework")]
unsafe extern "C" {
    fn CFRelease(object: *const c_void);
}

pub const FUNCTIONS: [(&CStr, Callback); 2] = [(c"openIOSurface", open), (c"closeIOSurface", close)];

unsafe extern "C" fn open(env: Env, info: Info) -> Value {
    unsafe {
        let [id] = arguments(env, info);
        let Some(id) = integer(env, id).and_then(|id| u32::try_from(id).ok()) else { return null(env) };
        let surface = IOSurfaceLookup(id);
        if surface.is_null() {
            return null(env);
        }
        let mut result = null_mut();
        napi_create_buffer_copy(env, size_of::<Surface>(), (&raw const surface).cast(), null_mut(), &mut result);
        result
    }
}

unsafe extern "C" fn close(env: Env, info: Info) -> Value {
    let (mut data, mut length) = (null_mut(), 0);
    unsafe {
        let [surface] = arguments(env, info);
        if napi_get_buffer_info(env, surface, &mut data, &mut length) == 0 && length == size_of::<Surface>() {
            CFRelease(data.cast::<Surface>().read_unaligned());
        }
    }
    null_mut()
}

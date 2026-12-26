//! Finds surfaces that another process created, as handles that `sharedTexture` of Electron accepts.
//!
//! - `lookup(id: number): Buffer | null`
//! - `release(handle: Buffer): void`

use std::ffi::{CStr, c_char, c_void};
use std::ptr::{null, null_mut};

type Env = *mut c_void;
type Value = *mut c_void;
type Callback = unsafe extern "C" fn(Env, *mut c_void) -> Value;
type Surface = *const c_void;

unsafe extern "C" {
    fn napi_get_cb_info(env: Env, info: *mut c_void, argc: *mut usize, argv: *mut Value, this: *mut Value, data: *mut *mut c_void) -> i32;
    fn napi_get_value_uint32(env: Env, value: Value, result: *mut u32) -> i32;
    fn napi_get_buffer_info(env: Env, value: Value, data: *mut *mut c_void, length: *mut usize) -> i32;
    fn napi_create_buffer_copy(env: Env, length: usize, data: *const c_void, copied: *mut *mut c_void, result: *mut Value) -> i32;
    fn napi_get_null(env: Env, result: *mut Value) -> i32;
    fn napi_create_function(env: Env, name: *const c_char, length: usize, callback: Callback, data: *mut c_void, result: *mut Value) -> i32;
    fn napi_set_named_property(env: Env, object: Value, name: *const c_char, value: Value) -> i32;
}

#[link(name = "IOSurface", kind = "framework")]
unsafe extern "C" {
    fn IOSurfaceLookup(id: u32) -> Surface;
}

#[link(name = "CoreFoundation", kind = "framework")]
unsafe extern "C" {
    fn CFRelease(object: *const c_void);
}

unsafe fn first_argument(env: Env, info: *mut c_void) -> Value {
    let (mut count, mut value) = (1, null_mut());
    unsafe { napi_get_cb_info(env, info, &mut count, &mut value, null_mut(), null_mut()) };
    value
}

unsafe extern "C" fn lookup(env: Env, info: *mut c_void) -> Value {
    let (mut id, mut result) = (0, null_mut());
    unsafe {
        let is_number = napi_get_value_uint32(env, first_argument(env, info), &mut id) == 0;
        let surface = if is_number { IOSurfaceLookup(id) } else { null() };
        if surface.is_null() {
            napi_get_null(env, &mut result);
        } else {
            napi_create_buffer_copy(env, size_of::<Surface>(), (&raw const surface).cast(), null_mut(), &mut result);
        }
    }
    result
}

unsafe extern "C" fn release(env: Env, info: *mut c_void) -> Value {
    let (mut data, mut length) = (null_mut(), 0);
    unsafe {
        let is_buffer = napi_get_buffer_info(env, first_argument(env, info), &mut data, &mut length) == 0;
        if is_buffer && length == size_of::<Surface>() {
            CFRelease(data.cast::<Surface>().read_unaligned());
        }
    }
    null_mut()
}

/// Called by Electron when the addon is loaded
#[unsafe(no_mangle)]
unsafe extern "C" fn napi_register_module_v1(env: Env, exports: Value) -> Value {
    let functions: [(&CStr, Callback); 2] = [(c"lookup", lookup), (c"release", release)];
    for (name, callback) in functions {
        let mut function = null_mut();
        unsafe {
            napi_create_function(env, name.as_ptr(), name.count_bytes(), callback, null_mut(), &mut function);
            napi_set_named_property(env, exports, name.as_ptr(), function);
        }
    }
    exports
}

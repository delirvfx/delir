//! The part of Node-API that is needed here

use std::ffi::{CStr, c_char, c_void};
use std::ptr::null_mut;

pub type Env = *mut c_void;
pub type Value = *mut c_void;
pub type Info = *mut c_void;
pub type Callback = unsafe extern "C" fn(Env, Info) -> Value;

unsafe extern "C" {
    fn napi_get_cb_info(env: Env, info: Info, count: *mut usize, values: *mut Value, this: *mut Value, data: *mut *mut c_void) -> i32;
    fn napi_get_value_int64(env: Env, value: Value, result: *mut i64) -> i32;
    fn napi_get_null(env: Env, result: *mut Value) -> i32;
    fn napi_create_function(env: Env, name: *const c_char, length: usize, callback: Callback, data: *mut c_void, result: *mut Value) -> i32;
    fn napi_set_named_property(env: Env, object: Value, name: *const c_char, value: Value) -> i32;
}

pub unsafe fn arguments<const N: usize>(env: Env, info: Info) -> [Value; N] {
    let (mut count, mut values) = (N, [null_mut(); N]);
    unsafe { napi_get_cb_info(env, info, &mut count, values.as_mut_ptr(), null_mut(), null_mut()) };
    values
}

/// None when the value is not a number.
pub unsafe fn integer(env: Env, value: Value) -> Option<i64> {
    let mut result = 0;
    (unsafe { napi_get_value_int64(env, value, &mut result) } == 0).then_some(result)
}

pub unsafe fn null(env: Env) -> Value {
    let mut result = null_mut();
    unsafe { napi_get_null(env, &mut result) };
    result
}

pub unsafe fn export(env: Env, exports: Value, name: &CStr, callback: Callback) {
    let mut function = null_mut();
    unsafe {
        napi_create_function(env, name.as_ptr(), name.count_bytes(), callback, null_mut(), &mut function);
        napi_set_named_property(env, exports, name.as_ptr(), function);
    }
}

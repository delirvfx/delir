//! - `openFd(pid: number, fd: number): number | null`: Duplicate a file descriptor of a child process.
//! - `closeFd(fd: number): void`

use std::ffi::{CStr, c_int, c_long};
use std::ptr::null_mut;

use crate::node::{Callback, Env, Info, Value, arguments, integer, null};

// The same on all architectures
const SYS_PIDFD_OPEN: c_long = 434;
const SYS_PIDFD_GETFD: c_long = 438;

unsafe extern "C" {
    fn syscall(number: c_long, ...) -> c_long;
    fn close(fd: c_int) -> c_int;
    fn napi_create_int32(env: Env, value: i32, result: *mut Value) -> i32;
}

pub const FUNCTIONS: [(&CStr, Callback); 2] = [(c"openFd", open_fd), (c"closeFd", close_fd)];

unsafe extern "C" fn open_fd(env: Env, info: Info) -> Value {
    unsafe {
        let [pid, fd] = arguments(env, info);
        let (Some(pid), Some(fd)) = (integer(env, pid), integer(env, fd)) else { return null(env) };
        let process = syscall(SYS_PIDFD_OPEN, pid as c_int, 0 as c_int) as c_int;
        if process < 0 {
            return null(env);
        }
        let duplicated = syscall(SYS_PIDFD_GETFD, process, fd as c_int, 0 as c_int) as c_int;
        close(process);
        if duplicated < 0 {
            return null(env);
        }
        let mut result = null_mut();
        napi_create_int32(env, duplicated, &mut result);
        result
    }
}

unsafe extern "C" fn close_fd(env: Env, info: Info) -> Value {
    unsafe {
        let [fd] = arguments(env, info);
        if let Some(fd) = integer(env, fd) {
            close(fd as c_int);
        }
    }
    null_mut()
}

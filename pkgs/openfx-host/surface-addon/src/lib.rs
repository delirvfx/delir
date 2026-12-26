//! Opens surfaces of `openfx-host` in the process of Electron, into the form that its `sharedTexture` accepts.
//! Windows doesn't need this, because `openfx-host` can open them there by itself.
#![cfg(unix)]

mod node;
#[cfg(target_os = "macos")]
#[path = "macos.rs"]
mod platform;
#[cfg(target_os = "linux")]
#[path = "linux.rs"]
mod platform;

use node::{Callback, Env, Value};

/// Called by Electron when the addon is loaded
#[unsafe(no_mangle)]
unsafe extern "C" fn napi_register_module_v1(env: Env, exports: Value) -> Value {
    let functions: [(_, Callback); 2] = platform::FUNCTIONS;
    for (name, callback) in functions {
        unsafe { node::export(env, exports, name, callback) };
    }
    exports
}

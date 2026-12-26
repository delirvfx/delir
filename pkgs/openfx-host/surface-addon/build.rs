fn main() {
    // The functions of Node-API are provided by Electron, which loads this
    println!("cargo:rustc-link-arg-cdylib=-undefined");
    println!("cargo:rustc-link-arg-cdylib=dynamic_lookup");
}

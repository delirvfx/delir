# openfx-host

Runs [OpenFX](https://openeffects.org) plugins for Delir in a process of its own, so that a plugin that crashes doesn't take the app with it.

- `src`: The host. It draws on the CPU, and returns pictures as surfaces that the app shows without copying.
- `src/surface`: Surfaces of each platform, which are `IOSurface` on macOS, textures of Direct3D 11 on Windows, and dma-buf on Linux. Only macOS has been tested on a real machine.
- `surface-addon`: Native addon for Electron to open the surfaces. Windows doesn't need it.
- `test-plugin`: Plugin used by the tests.

`pnpm dev` and `pnpm build` in the root build them when [Rust](https://rustup.rs) is installed. Run the tests by the following, where the first one builds the plugin.

```sh
cargo build --workspace && cargo test --workspace
```

The code is based on [ec-extension-ofx](https://github.com/glumbis/ec-extension-ofx). See `LICENSE-ec-extension-ofx`.

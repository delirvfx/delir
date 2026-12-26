# openfx-host

Runs [OpenFX](https://openeffects.org) plugins for Delir in a process of its own, so that a plugin that crashes doesn't take the app with it. Only macOS is supported.

- `src`: The host. It draws on the CPU, and returns pictures as surfaces that the app shows without copying.
- `surface-addon`: Native addon for Electron to find the surfaces.
- `test-plugin`: Plugin used by the tests.

`pnpm dev` and `pnpm build` in the root build them when [Rust](https://rustup.rs) is installed. Run the tests by the following, where the first one builds the plugin.

```sh
cargo build --workspace && cargo test --workspace
```

The code is based on [ec-extension-ofx](https://github.com/glumbis/ec-extension-ofx). See `LICENSE-ec-extension-ofx`.

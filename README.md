# Delir

Web Technology driven VFX Application.

Runs on Windows, macOS, Linux, and in browsers.

The code before the move to the current technology stack is kept in [hanakla/delir-archived](https://github.com/hanakla/delir-archived).

![screenshot](./assets/screenshot.png)

## Concept

- **Movie Production with Programming**
  - First class `p5.js` support for video production
  - Can be make custom post processing plugin with HTML5 Canvas and WebGL
- Standalone engine (`@delirvfx/core2`) for makes your VFX app
  - Modern and simple software architecture
- Works on Web technology for rapid development (Fully TypeScript, HTML5, Canvas and WebGL)

## Feature

- Video, Image, Audio, Text and P5.js support
- Adjustment clip
- Keyframe animation editor
  - With Expression support by JavaScript(TypeScript)
- Post processing plugin support with Canvas2DContext and WebGL(experimental, now in develop)
- Rendering to MP4, WebM and MOV with WebCodecs and [Mediabunny](https://mediabunny.dev/)

## For developer

### How to develop Post processing plugin

See [the bundled plugins](./pkgs/post-effect-plugins)

### Run Delir for development

1. Install [Node.js](https://nodejs.org/) 26 and [pnpm](https://pnpm.io/) 12.
   The exact versions are pinned in `package.json`.

2. Clone this repository

```
git clone git@github.com:delirvfx/delir.git
```

3. Install dependencies and start development

```
pnpm install
pnpm dev
```

Ctrl+C to interrupt

#### Run in a browser

```
pnpm dev:web
```

Open http://localhost:5180/ with Chrome or Edge. WebGPU and the File System Access API are required.
`pnpm build` puts static files for web servers into `pkgs/delir/out/`. Serve them over HTTPS from the root of an origin.

Imported media are copied into the storage of the browser, and a saved project refers to them.
Export the project as a package to open it in another browser or in the desktop app.

#### Checks

```
pnpm typecheck
pnpm test
pnpm lint
```

#### Production building

Builds for the platform of the machine you are using. The result is in `release/`.

```
pnpm run package
```

### Path to code

- pkgs
  - **delir** -- Frontend of Delir built with Next.js, for Electron and browsers
    - **electron** -- Main process, preload script, and the native API exposed to the page
    - **src/infra** -- Everything that depends on the platform, split into `.electron.ts` and `.web.ts`. The rest of the app must not use `window.native` or branch on the platform by itself
    - **src/domain** -- Operation / Action / Store / Utils set by domain
      - **Editor** -- Editor state and actions
      - **Preference** -- Editor preference state and actions
      - **Project** -- Project(Document) state and actions
      - **Renderer** -- Delir engine state and actions
    - **src/components** -- UI components based on Base UI and Tailwind CSS
    - **src/modals** -- Modal windows
    - **src/utils** -- View utilities non relate some domain
    - **src/views** -- View components
  - **core2** -- Core module codes called `@delirvfx/core2` (Project structure, engine, calculation, renderer)
  - **core-ui** -- Preview canvas with selecting and transforming clips
  - **deream** -- Movie exporter using WebCodecs
  - **post-effect-plugins** -- Built-in Delir plugins

## Contributors

### Code Contributors

This project exists thanks to all the people who contribute. [[Contribute](CONTRIBUTING.md)].
<a href="https://github.com/delirvfx/delir/graphs/contributors"><img src="https://opencollective.com/delirvfx/contributors.svg?width=890&button=false" /></a>

### Financial Contributors

Become a financial contributor and help us sustain our community. [[Contribute](https://opencollective.com/delirvfx/contribute)]

#### Individuals

<a href="https://opencollective.com/delirvfx"><img src="https://opencollective.com/delirvfx/individuals.svg?width=890"></a>

#### Organizations

Support this project with your organization. Your logo will show up here with a link to your website. [[Contribute](https://opencollective.com/delirvfx/contribute)]

<a href="https://opencollective.com/delirvfx/organization/0/website"><img src="https://opencollective.com/delirvfx/organization/0/avatar.svg"></a>
<a href="https://opencollective.com/delirvfx/organization/1/website"><img src="https://opencollective.com/delirvfx/organization/1/avatar.svg"></a>
<a href="https://opencollective.com/delirvfx/organization/2/website"><img src="https://opencollective.com/delirvfx/organization/2/avatar.svg"></a>
<a href="https://opencollective.com/delirvfx/organization/3/website"><img src="https://opencollective.com/delirvfx/organization/3/avatar.svg"></a>
<a href="https://opencollective.com/delirvfx/organization/4/website"><img src="https://opencollective.com/delirvfx/organization/4/avatar.svg"></a>
<a href="https://opencollective.com/delirvfx/organization/5/website"><img src="https://opencollective.com/delirvfx/organization/5/avatar.svg"></a>
<a href="https://opencollective.com/delirvfx/organization/6/website"><img src="https://opencollective.com/delirvfx/organization/6/avatar.svg"></a>
<a href="https://opencollective.com/delirvfx/organization/7/website"><img src="https://opencollective.com/delirvfx/organization/7/avatar.svg"></a>
<a href="https://opencollective.com/delirvfx/organization/8/website"><img src="https://opencollective.com/delirvfx/organization/8/avatar.svg"></a>
<a href="https://opencollective.com/delirvfx/organization/9/website"><img src="https://opencollective.com/delirvfx/organization/9/avatar.svg"></a>

# Manafish Simulator

Practise piloting the Manafish ROV in your browser. The simulator uses the
Manafish app's controls and instruments and runs the Pico flight controller
in WebAssembly.

## Development

Install [Bun](https://bun.sh), Node.js 24 or newer and tar.

```sh
bun install --frozen-lockfile
bun run dev
```

Open the local URL in a browser with WebGL 2. Press **H** for controls and
**Esc** to pause.

`bun run check` runs formatting checks, lint, tests and the production build.
`bun run build` writes the static site to `dist/`.

## Updating the simulator

To refresh the cockpit, vehicle defaults and flight controller, install Nix
and place clean checkouts of `app`, `firmware` and `mcu-firmware` alongside
this repository. Run `bun run sync` and commit the updated files together
with `manafish.lock.json`.

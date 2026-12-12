# Manafish ROV simulator

Practice piloting the eight-thruster Manafish through a kelp channel in a browser.
The simulator runs locally with WebGL 2. It has no connection to an ROV or the
desktop app.

## Run

Use Node.js 24 or newer and npm. From this repository, run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Run `npm test` for the physics tests and
`npm run build` to type-check the project and build the static site in `dist/`.

## First dive

The ROV starts at 6 m with both holds off. Watch the suspended particles and
yellow tether as the current carries the vehicle. Press **U** to level the
vehicle and maintain heading, then **O** to hold the current depth. These modes
still allow horizontal drift. Try holding position beside a rock using short
bursts of thrust. Switch to the onboard camera with **C** and repeat.

| Control | Keys |
| --- | --- |
| Forward / reverse | W / S |
| Left / right | A / D |
| Rise / dive | Space / Left Shift |
| Pitch up / down | I / K |
| Yaw left / right | J / L |
| Roll left / right | Q / E |
| Toggle stabilization / depth hold | U / O |
| Edit the target depth | T, then ↑ / ↓ in 0.1 m steps and Enter |
| Switch camera / toggle light | C / F |
| Pause / show controls | Esc / H |

Drag to orbit in chase view, scroll to zoom and double-click to recenter.
The settings menu adjusts nominal current speed from 0 to 1 m/s. **Reset dive**
restores the starting pose and line, keeping the selected current.
The current arrow shows horizontal flow relative to the ROV's heading.

On touchscreens, use the move and turn sticks and the heave and roll sliders.
For a standard gamepad, the simulator maps movement to the left stick, yaw and
pitch to the right stick, dive and rise to LT and RT, and roll to LB and RB.
Custom bindings from the desktop app stay in the app.

## Model and assumptions

- The model and icon are copied from Manafish app revision `3ab4d3c`
  (`public/manafish.glb` and `src-tauri/icons/64x64.png`). The HUD adapts the
  app's piloting layout, icons, keyboard defaults and direction vector.
- Physics advances at 120 Hz. The first six inputs follow the app's order
  and signs (forward, right, down, pitch up, yaw right, roll right). The two
  auxiliary channels have no attached equipment. Control rates and the rotor
  display use the stock firmware settings at `cc11455`.
- Drag depends on velocity relative to the local water in each body axis.
  The flow field combines vertical shear and moving eddies. A 40-segment line
  experiences drag and buoyancy and pulls at the rear connector. The surface
  endpoint is fixed, and an automatic reel pays out up to 32 m.
- Effective mass (5.8 kg), drag, buoyancy, thrust, controller gains and tether
  properties are estimates. The site uses simplified collision shapes. The
  simulation omits knots and propeller entanglement. Treat speeds, loads and
  stopping distances as practice feedback until calibrated against dive data.

The simulation and controls are independent of the scene. The seafloor and rock
positions live in `src/terrain.ts`, shared by contact detection and rendering.
The water and marine life are in `src/ocean.ts`.

## License

AGPL-3.0-or-later. See [LICENSE](LICENSE).

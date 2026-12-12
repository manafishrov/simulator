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

Open the local URL printed by Vite. Run `npm test` for physics and layout tests and
`npm run build` to type-check the project and build the static site in `dist/`.

## First dive

You start at 6 m looking through the onboard camera. Both holds are off.
Watch the current carry you past the kelp, then press **U** to level the ROV
and **O** to hold depth. You can still drift sideways. Try holding position
beside a rock using short bursts of thrust.

**View** switches between the app’s Piloting and Viewing presets. You can also
hide the instruments there. Press **C** for an exterior view of the thrusters
and tether. Drag to orbit, scroll to zoom and double-click to recenter.

The original score, *Sounding*, starts on the first click, tap or keypress.
Its tone changes with depth and its rhythm responds to thruster effort.
Press **M** to mute it. On touchscreens, music and help are in Settings.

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
| Take photo / start or stop recording | P / R |
| Toggle music | M |
| Pause or resume / show controls | Esc / H |

Photos and recordings save the camera feed to your browser’s downloads without
the instruments or soundtrack. Video capture requires MediaRecorder support.

In Settings you can adjust nominal current speed from 0 to 1 m/s and check
local flow, speed, cable length and tension. The arrow shows flow relative to the ROV’s
heading. **Reset dive** restores the starting pose, tether and onboard camera.
It keeps the current strength you selected.

On touchscreens, use the move and turn sticks and the heave and roll sliders.
For a standard gamepad, the simulator maps movement to the left stick, yaw and
pitch to the right stick, dive and rise to LT and RT, and roll to LB and RB.
Custom bindings from the desktop app stay in the app.

## Model and assumptions

- The exterior and icon come from Manafish app revision `3ab4d3c`
  (`public/manafish.glb` and `src-tauri/icons/64x64.png`). The simulator loads
  the model only in chase view. Its mesh was simplified with glTF Transform
  4.5.1 and Meshoptimizer 1.3.0 (`simplify` with ratio 0.25 and error 0.002,
  then `meshopt`). All 207 model nodes and the eight moving rotors are preserved.
- The camera feed fills the window. The overlay uses the app’s
  4:3 reference frame, factory placements, scientific attitude indicator,
  icons and touch controls. On short phones, instruments can move outside the
  frame to clear the sticks. The browser toolbar adds simulation controls.
- Connection delay is zero in the local simulation. RPM, battery charge,
  current draw and temperatures are estimates. Custom app layouts, object
  detection and hardware connections are outside the simulator.
- Physics advances at 120 Hz. The first six inputs follow the app's order
  and signs (forward, right, down, pitch up, yaw right, roll right). The two
  auxiliary channels have no attached equipment. Control rates and the rotor
  display use the stock firmware settings at `cc11455`.
- Drag depends on velocity relative to the local water in each body axis.
  The flow field combines vertical shear and moving eddies. A 40-segment line
  experiences drag and buoyancy and pulls at a fitting on the top center rail.
  The surface endpoint is fixed, and an automatic reel pays out up to 32 m.
  Turning toward the anchor can bring the cable into the onboard camera view.
- Effective mass (5.8 kg), drag, buoyancy, thrust, controller gains and tether
  properties are estimates. The site uses simplified collision shapes. The
  simulation omits knots and propeller entanglement. Treat speeds, loads and
  stopping distances as practice feedback until calibrated against dive data.

The simulation and controls are independent of the scene. The seafloor and rock
positions live in `src/terrain.ts`, shared by contact detection and rendering.
The water and marine life are in `src/ocean.ts` and `src/jellies.ts`.

## License

AGPL-3.0-or-later. See [LICENSE](LICENSE).

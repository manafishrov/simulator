# Manafish ROV simulator

Pilot the eight-thruster Manafish on one fictional seabed. Four launch points
give the 190 m tether overlapping coverage of the reef, canyon, rift and seamount.
The 15 achievements include historic wrecks, archaeological finds and natural landmarks.
The simulator runs locally with WebGL 2 and WebAssembly. It has no connection to an ROV or the
desktop app.

## Run

Use Node.js 24 or newer and npm. From this repository, run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Run `npm test` for control, physics and layout tests and
`npm run build` to type-check the project and build the static site in `dist/`.

## First dive

Select **Launch ROV** or press **Enter** to release Manafish into the swell.
The scripted drop follows the vehicle through the surface and moves into its
camera. Control passes to you at 6 m with both holds off. The launch always
plays through. Press **Esc** or tap pause to return to the launch screen.
**Resume dive** keeps the vehicle and cable where you left them. **New dive**
plays the drop again. Every launch picks one of the four moorings at random.
The browser saves only the IDs of discoveries, never the launch point or dive.

Press **U** to level the ROV and **O** to hold depth. Pause and open
**Achievements** to locate yourself on the chart. If you start in the kelp
channel, use **W** to head north. You can still drift sideways in the current.
The first wreck lies just beyond the kelp. Follow the slope northwest for
the tug or continue north into deeper water to find the flying boat.
Centre any wreck in the onboard camera from within 7 m to log it.
Natural landmarks unlock as you enter them. **Achievements** on the launch
screen shows a relief chart and clues to the remaining sites. Bearings and
distances refer to the named launch point. Follow the link on a notification
or in the log to read about the real location. If browser storage is blocked,
the log lasts for the current session.

To look for the cave, head east from the kelp channel at about 7 m depth.
A narrow opening leads to a fork. The northern passage descends into a
trench and branches towards a limestone gallery. The southern passage has
skylights and sponge beds. A side passage leads to a whale skeleton. The
inner and outer routes converge at the jellyfish chamber. Watch the line tension as you turn around
pillars.

In open water, hold **Space** to surface. Waves can wash over the lens as the ROV bobs.
Water drains off the glass and leaves beads that refract the view. Hold
**Left Shift** to dive again. Photos and recordings include the wet lens.

**View** switches between the app’s Piloting and Viewing presets. You can also
hide the instruments there. Press **C** for an exterior view of the thrusters
and tether. Drag to orbit, scroll to zoom and double-click to recenter.

The original score, *Sounding*, starts on the first click, tap or keypress.
Its tone changes with depth and its rhythm responds to thruster effort.
Press **M** to mute it. Music, controls, achievements and settings are on the launch screen.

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

The app sends each keyboard axis independently. Holding **W+D** commands full
forward and full right. A touch stick limits diagonal travel to its circular
edge. With both holds off, thrust follows the hull, so cable pull can tip the
camera up and carry the vehicle to the surface. Use **U** and **O** to practise
level movement at a fixed depth.

**T** opens on the held target or the current depth. Edits reach the controller
after 75 ms or when you close the editor. **Enter** engages hold at the draft
depth. Closing without engaging leaves a pending target for **O**. Releasing
hold clears it.

Photos and recordings save the camera feed to your browser’s downloads without
the instruments or soundtrack. Video capture requires MediaRecorder support.

In Settings you can adjust nominal current speed from 0 to 1 m/s and check
local flow, speed, cable length and tension. The arrow shows flow relative to the ROV’s
heading. Automatic rendering adjusts the 3D image resolution to the frame
rate. Performance fixes it at 65% of the full linear resolution. Full resolution
keeps the camera at its native limit. The instrument text stays sharp in all modes.

On touchscreens, use the move and turn sticks and the heave and roll sliders.
Gamepads are off by default. Press a gamepad button so the browser can detect
it, then choose the controller in Settings. The simulator’s standard preset maps
movement to the left stick, yaw and pitch to the right stick, dive and rise to
LT and RT, and roll to LB and RB. Custom app bindings stay in the app.

## Flight controller

The browser runs the unmodified Pico controller from `mcu-firmware` revision
`fb8fe7e`, compiled to WebAssembly with the adapter in `controller/bridge.c`.
The adapter uses the factory settings from `firmware` revision `cc11455`.
The checked-in `src/controller.wasm` is sufficient for normal builds and tests.
To regenerate it, put that revision of `mcu-firmware` beside this repository
and run `sh controller/build.sh` with Zig 0.13.0 on your PATH.

The app’s eight direction channels reach the controller at 60 Hz. The simulated
pressure sensor samples at 20 Hz and filters depth rate over 100 ms. The Pico
processes idealized gravity and angular velocity at 500 Hz. The instruments use
its attitude estimate, targets and work percentage. Motor commands take effect
immediately and the estimated propeller speeds lag behind.

The factory mixer assigns opposite coefficients to sway and yaw on every motor.
For example, equal positive sway and yaw commands cancel in the motor output.
The eight motor readings follow that mixer. To simulate independent movement
and turning, the hull uses the six demands before mixing, measured by running
the same sample on a copy of the controller with an identity matrix. This can
produce simulated motion even when those motor commands cancel.

## Seabed and wrecks

The simulation blends three areas of real relief with a hand-shaped shelf,
cave passages and local silt beds. Source distances and depths are compressed
independently. All wrecks are original approximations. Their locations,
depths, fittings and state of preservation are fictional. The chart is
unsuitable for navigation.

Elevation data comes from [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)
on AWS, accessed 12 December 2026. Global ETOPO1 terrain data by the U.S.
National Oceanic and Atmospheric Administration. United States 3DEP and
global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.
See [source attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

Run `python3 scripts/bathymetry.py` with ImageMagick installed to rebuild
`src/depths.json`. It decodes and downsamples zoom 9 Terrarium tiles 82/199
(Monterey), 196/211 (Mid-Atlantic Ridge) and 35/228 (Hawaiʻi). The grids ship
with the simulator. No map service or API key is needed during a dive.

- [M/S Kystbas](https://www.dykking.no/nyheter/2857-m-s-kystbas-ved-askoybroen)
  was a 15.21 m fishing boat lost near Askøy in 2002.
- [D/S Kraft](https://www.dykking.no/nyheter/1210) was a 14.27 m steam tug
  lost in Karmsundet in 1930.
- The [Short Sunderland Mk III](https://dykking.no/nyheter/5264-unikt-flyvrak-ved-munkholmen-2023)
  was sunk off Munkholmen near Trondheim in 1945. Its wings span 34.39 m.
  The real site is at 57–72 m. The simulated aircraft rests on a shelf
  about 16 m below the surface.
- Great Lakes references from NOAA include [Ishpeming](https://thunderbay.noaa.gov/shipwrecks/ishpeming.html),
  [City of Alpena](https://thunderbay.noaa.gov/shipwrecks/city-of-alpena.html)
  and [Marine City](https://thunderbay.noaa.gov/shipwrecks/marine_city.html).
- The [Kyrenia](https://nauticalarch.org/projects/kyrenia-shipwreck-excavation/)
  and [Uluburun](https://nauticalarch.org/projects/uluburun-late-bronze-age-shipwreck-excavation/)
  excavations inspired the amphoras and copper cargo. The full list of
  location references is in `src/atlas.ts`.

## Model and assumptions

- The exterior and icon come from Manafish app revision `3ab4d3c`
  (`public/manafish.glb` and `src-tauri/icons/64x64.png`). The simulator loads
  the model for the launch and exterior camera. Its mesh was simplified with glTF Transform
  4.5.1 and Meshoptimizer 1.3.0 (`simplify` with ratio 0.25 and error 0.002,
  then `meshopt`). All 207 model nodes and the eight moving rotors are preserved.
- The pilot feed and instruments share the app’s camera rectangle. The
  firmware defaults to 1440 × 1080. The feed preserves that 4:3 aspect
  with black bars, while the rendering resolution adapts to performance.
  The overlay uses the factory placements, scientific attitude indicator,
  icons and touch controls. On short phones, instruments can move outside the
  frame to clear the sticks. The pause button opens the simulator menu.
- Connection delay is zero in the local simulation. RPM, battery charge,
  current draw and temperatures are estimates. Custom app layouts, object
  detection and hardware connections are outside the simulator.
- Physics advances at 120 Hz. The first six inputs follow the app's order
  and signs (forward, right, down, pitch up, yaw right, roll right). The two
  auxiliary channels (1/2 and 3/4) have no attached equipment.
- Five overlapping waves drive the surface mesh, pressure readings, floating
  tether and the waterline on the camera glass. The surface response uses four
  buoyancy samples and reduces thrust as propellers emerge. The lens uses
  screen-space refraction, runoff and short-lived bubbles.
- Cliff walls and sand use [Cliff Side](https://polyhaven.com/a/cliff_side)
  and [Gravelly Sand](https://polyhaven.com/a/gravelly_sand) from Poly Haven
  (CC0). The local WebP versions combine diffuse colour and ambient occlusion.
- The sky uses [Aristea Wreck (Pure Sky)](https://polyhaven.com/a/aristea_wreck_puresky)
  by Greg Zaal and Jarod Guest (CC0). The panorama combines its upper hemisphere
  with a procedurally generated coastline. The distant mountains are scenery.
- Drag depends on velocity relative to the local water in each body axis.
  The flow field combines vertical shear, moving eddies and shelter inside the
  cave. A 96-segment line experiences drag and buoyancy and pulls at a
  fitting on the top center rail. The surface endpoint is fixed. The reel
  responds to tension and pays out up to 190 m to allow for bends in the cave.
  Turning toward the anchor can bring the cable into the onboard camera view.
- Effective mass (5.8 kg), drag, buoyancy, thrust and tether
  properties are estimates. The hull and line collide with the main wreck
  surfaces, cave walls and simplified reef shapes. Small fittings and rigging
  are decorative. The simulation omits knots and propeller entanglement. Treat speeds, loads and
  stopping distances as practice feedback until calibrated against dive data.

The simulation and controls are independent of the scene. The seafloor and rock
positions live in `src/terrain.ts`, shared by contact detection and rendering.
The water and marine life are in `src/ocean.ts`, `src/jellies.ts` and
`src/grotto.ts`. The launch is in `src/launch.ts`. The wreck meshes and survey
log are in `src/wrecks.ts` and `src/discoveries.ts`.

## License

AGPL-3.0-or-later. See [LICENSE](LICENSE).

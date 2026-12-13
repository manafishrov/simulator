# Manafish ROV simulator

Pilot the eight-thruster Manafish on one continuous fictional seabed.
A surface tender follows the ROV so you can visit every site in a single dive.
The 42 achievements cover wrecks, archaeology, underwater structures, wildlife, reefs and flooded caves.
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
The scripted drop follows the vehicle through the surface, passes through a cutaway of the
electronics housing and lines up with the camera port. Control passes to you at 6 m
with both holds off. The launch always plays through. Press **Esc** or tap pause to return to the launch screen.
**Resume dive** keeps the vehicle and cable where you left them. **New dive**
plays the drop again. Each launch samples a fresh open-water position across the survey.
The wrecks, caves and animal routes stay in place between dives.
The browser saves the pilot profile and discoveries locally. Each new dive
starts with a fresh vehicle state, cable and launch point.

Press **U** to level the ROV and **O** to hold depth. You can still drift
sideways in the current. Shallow shelves drop into connected channels
up to about 98 m deep.
Silt settles in the shallows around the ruins. Climb a few metres to
see farther. Green plankton-rich banks, blue Atlantic water and pale
turquoise reef water blend into the open sea as you travel.
In deep water, use the lights and watch the cable tension and depth reading.
A depth target below the bottom cannot move the hull through the seabed.

The simulated 3 Ah pack lasts about 23 minutes at continuous forward thrust
with factory settings and the lights on. Ease off the thrusters or press
**F** to switch off the lights and save power. Warnings appear at 30%, 15%
and 5%. Leave time to get out of a cave and climb to the surface.

Surface anywhere, pause and choose **Swap battery** to keep exploring on
the same dive. Within 30 cm of the waves, the crew will also replace an
empty pack automatically. Lose power deeper down and the dive ends. Your
recording saves, and you can still check the route and achievements before
launching again. The pause screen shows remaining charge even if you change
the voltage calibration of the pilot display.

Follow the debris, shoals and mooring lines. Frame part of a wreck or structure
within 9.5 m of the camera to log it. Wildlife passes return on a loop.
Watch for tight balls of silver fish in open water. Hang back to see
hunters cut through them, or drive through and watch the shoal part and regroup.
Most species register within 8 m. Get within 5 m of a sixgill shark,
4 m of a turtle or 3.2 m of a black seadevil. The first sighting of
each of the twelve featured species earns a wildlife achievement and counts toward the overall total.
Give giant squid room. Hold a bright beam on one from close range and it
will jet away, leaving a cloud of ink. Back out or wait for the water to clear.
The two main reefs and hidden chambers unlock as you enter them.
Your first cave discovery starts a separate count for the ten finds in the
cave system. These count toward the same 42 achievements. Dive clues
focus on the remaining cave finds while you explore inside.
Closer to the bottom, watch for crabs walking sideways, sea stars, urchins
and anemones moving in the current. These small animals live across the
survey. The log tracks reef visits and larger animals.
**Achievements** lists only your finds,
with links to the real places that inspired them.

For a lead, pause and choose **Dive clue**. It gives a rough heading,
distance, depth and something to look for. Pause again to refresh the
directions. Once you log the find, the next clue points somewhere new.
Hide the clue or start a new dive to clear it.

Open **Dive map** from the pause menu to see your track, heading and the
seabed around your route. Drag to pan, zoom with the buttons or mouse wheel,
and select a pin for distance, compass bearing and depth. **All finds**
includes previously discovered sites and first sightings of wildlife.
An animal can move away from its pin. For wildlife logged before the map
was added, the next sighting supplies the pin. Each new dive clears the
route and launch point while keeping the discoveries.
If browser storage is blocked, changes last for the current session.

In open water, hold **Space** to surface. Waves can wash over the lens as the ROV bobs.
Water drains off the glass and leaves beads that refract the view. Hold
**Left Shift** to dive again. Photos and recordings include the wet lens.

All driving uses the onboard camera. **View** switches between Piloting,
Viewing and your saved layouts. It can also hide the instruments.

The original score, *Sounding*, starts on the first click, tap or keypress.
The music crossfades between open water, shallow shelves, wrecks, caves and
deep channels. Its rhythm responds to thruster effort.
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
| Action 1 positive / negative | 1 / 2 |
| Action 2 positive / negative | 3 / 4 |
| Toggle simulated fish detection | V |
| Toggle light | F |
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
A recording keeps its original dimensions if you change camera presets mid-dive.

## Settings

Open **Settings** on the launch or pause screen. **General** lets you
adjust nominal current speed from 0 to 1 m/s and check
local flow, speed, cable length and tension. The arrow shows flow relative to the ROV’s
heading. Automatic rendering adjusts the 3D image resolution to the frame
rate. Performance fixes it at 65% of the full linear resolution. Full resolution
keeps the camera at its native limit. The instrument text stays sharp in all modes.

On touchscreens, use the move and turn sticks and the heave and roll sliders.
Gamepads are off by default. Press a gamepad button so the browser can detect
it, then choose the controller in Settings. The simulator’s standard preset maps
movement to the left stick, yaw and pitch to the right stick, dive and rise to
LT and RT, and roll to LB and RB. In **Controls**, select a binding and hold
a key or move a controller input for half a second. Start and end values
set the usable range and direction. Each controller has its own bindings.
Touch settings include stick size, left/right swap and hiding the controls
while a selected gamepad is connected.

- **Appearance** sets the colour mode and theme. **View** edits the 64 × 48
  instrument grid. Duplicate a layout with **+**, drag instruments or use
  arrow keys, then choose sizes and anchors. Delete removes the selection.
  The attitude indicator has Scientific, Classic and 3D model styles.
- **Model** sets the filament colour and material for the body, accents,
  thruster holders and propellers. Drag the preview to rotate it.
- **Camera** controls resolution, frame rate, crop, image processing and
  orientation. Camera cadence is independent of physics. Browser support
  determines the available recording codec, bitrate and keyframe control.
  **Object Detection** uses visible simulated fish schools. Its confidence
  estimate depends on distance and framing.
- **Regulator** sets PID gains, rates, FPV mode and direction coefficients.
  **Power** sets manual, action and regulator limits and battery voltages.
  **Calibration** includes simulated motor tests, pin assignment, spin,
  the eight-channel allocation matrix and deadzone avoidance. The supplied
  presets and nullspace calculation come from the app.
- **System** sets the vehicle name, water type and input smoothing. Export a
  simulator profile here or import supported fields from a Manafish JSON
  backup. Network, hardware, directories and scripts are excluded. The
  importer reports how many custom capability widgets it skipped.
- **CSV logging** records simulated blackbox readings at 10 Hz when enabled.
  Download the files before closing or reloading the tab. Pausing a dive
  pauses the telemetry and video recorders. A new dive starts a fresh log
  and ends any current video recording.

## Flight controller

The browser runs the unmodified Pico controller from `mcu-firmware` revision
`fb8fe7e`, compiled to WebAssembly with the adapter in `controller/bridge.c`.
The adapter starts with the factory settings from `firmware` revision `cc11455`.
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
produce simulated motion even when those motor commands cancel. Custom
allocations and pin directions are projected onto the same fixed hull.
The Pico computes the motor outputs, including clipping and compensation.
The projection approximates the resulting forces before motor saturation.

## Seabed and wrecks

The simulation blends three areas of real relief with a hand-shaped shelf,
branching channels, four cave entrances and local silt beds. Source distances and
depths are compressed independently. The wrecks are original approximations.
Shallow groundings stay on shelves and the deep wrecks sit in channels.
The fictional survey preserves neither geographic distances nor exact depths.

- The clocks and empty belfry of [old Curon](https://www.italia.it/en/south-tyrol/things-to-do/curon-and-the-sunken-bell-tower)
  stand above the water. The ruins and steps are below.
- The [Aquarius life support buoy](https://environment.fiu.edu/aquarius/working-with-aquarius/facilities-vessels/_assets/lsb-specifications.pdf)
  has a 10 m hull and an umbilical to the underwater lab.
- [Black seadevils](https://www.mbari.org/news/amazing-black-sea-devil-anglerfish-observed-in-monterey-bay/)
  drift much closer to the surface here than in the Monterey Canyon footage.
  Look for a pinprick of light in the dark. [Sixgill sharks](https://www.seattleaquarium.org/stories/the-seattle-aquariums-exciting-research-initiative-focused-on-the-ancient-elusive-sixgill-shark/)
  make slow passes above the deepest wrecks.
- The volcanic ledge and schools of striped fish draw on
  [Baixa do Espelho](https://dive.visitazores.com/en/divespots/baixa-do-espelho) in the Azores.
  [Molasses Reef](https://floridakeys.noaa.gov/zones/spas/molasses.html) in the Florida Keys
  inspired the sandy channel between the coral ridges.
- The cave draws on the sulphide cloud and fallen trees of
  [Cenote Angelita](https://www.cenoteangelita.com/cenote_maps.htm) and the
  Ice Age animal remains at [Hoyo Negro](https://hoyonegro.ucsd.edu/).
  A low passage connects the two shafts beneath the limestone.
  The western hall opens onto two more loops. Its skylight draws on
  [El Pit](https://travel.padi.com/es/viaje-buceo/yucatan-peninsula/cenote-the-pit-dos-ojos-grotduiken-17119/).
  Other galleries draw on the [gypsum crystals at Naica](https://boletinsgm.igeolcu.unam.mx/bsgm/index.php/component/content/article/313-sitio/articulos/cuarta-epoca/5901/1535-5901-5-garcia)
  and the painted walls of [Cosquer Cave](https://archeologie.culture.gouv.fr/archeo-sous-marine/en/cosquer-cave).
  The [San Andrés canoe](https://www.gob.mx/cultura/prensa/arqueologos-localizan-canoa-prehispanica-en-un-cenote-durante-proyecto-del-tren-maya?idiom=es-MX)
  inspired the dugout. The lower passage borrows the glow of disturbed
  plankton from [Mosquito Bay](https://www.discoverpuertorico.com/article/virtual-tour-through-puerto-ricos-natural-wonders).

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
  about 68 m below the surface.
- [Blücher](https://www.kystverket.no/oljevern-og-miljoberedskap/skipsvrak/blucher/)
  lies keel up off Askholmene in the Oslofjord. The scaled model follows
  the [recorded depth profile](https://riksantikvaren.no/fredninger/blucher/),
  from the raised stern near 60 m to the buried bow at 90 m.
- The [RMS Titanic](https://www.noaa.gov/rms-titanic) bow section and the
  [USS Oriskany](https://floridapanhandledivetrail.com/Ships/Oriskany)
  artificial reef are scaled to fit the survey and the ROV's depth range.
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
  the original GLB once and shares the geometry across the launch, model
  preview, calibration and 3D indicator. They use the app’s print shaders,
  material parameters and filament colours. The launch adds a cable fitting
  and underwater lighting.
- The pilot feed and instruments share the app’s camera rectangle. The
  firmware defaults to 1440 × 1080. The feed preserves that 4:3 aspect
  with black bars, while the rendering resolution adapts to performance.
  The overlay uses the factory placements, scientific attitude indicator,
  icons and touch controls. On short phones, instruments can move outside the
  frame to clear the sticks. The pause button opens the simulator menu.
- Connection delay is zero in the local simulation. RPM, battery charge,
  current draw and temperatures are estimates. The simulator does not run
  native inference or Python actions, manage firmware or SD cards, or
  connect to physical devices through the app. Profiles do not sync live.
- Physics advances at 120 Hz. The first six inputs follow the app's order
  and signs (forward, right, down, pitch up, yaw right, roll right). The two
  auxiliary channels (1/2 and 3/4) are unassigned in the factory mixer.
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
  fitting on the top center rail. The simulated tender holds station within 22 m
  and follows at up to 3 m/s beyond that. It waits while the ROV is under
  the headland. The 190 m reel keeps slack for bends and limits the pull
  on the vehicle to 2.5 N during normal travel. These are simulator settings.
  Turning toward the tender can bring the cable into the onboard camera view.
- Effective mass (5.8 kg), drag, buoyancy, thrust and tether
  properties are estimates. The hull and line collide with the main wreck
  surfaces, cave walls and simplified reef shapes. Small fittings and rigging
  are decorative. The simulation omits knots and propeller entanglement. Treat speeds, loads and
  stopping distances as practice feedback until calibrated against dive data.

The simulation and controls are independent of the scene. The seafloor and rock
positions live in `src/terrain.ts`, shared by contact detection and rendering.
Water and marine life are in `src/ocean.ts`, `src/water.ts`, `src/reefLife.ts`,
`src/seabedLife.ts`, `src/jellies.ts`, `src/wildlife.ts`, `src/grotto.ts`, `src/caverns.ts` and `src/caveLife.ts`.
The launch is in `src/launch.ts`. The wrecks, underwater
structures and debris are in `src/wrecks.ts`, `src/sites.ts` and `src/trails.ts`.
The survey log is in `src/discoveries.ts`. The dive map and its route samples are in
`src/chart.ts` and `src/track.ts`.

## License

AGPL-3.0-or-later. See [LICENSE](LICENSE).

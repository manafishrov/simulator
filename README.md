# Manafish ROV simulator

Pilot the eight-thruster Manafish on one continuous fictional seabed.
A surface tender follows the ROV so you can visit every site in a single dive.
The dive log covers 54 discoveries, including 15 animal species.
Return to any logged find to practise piloting or take a closer look.
The simulator runs locally with WebGL 2 and WebAssembly. It has no connection to an ROV or the
desktop app.

## Run

Install Bun 1.3.13, Node.js 24 or newer and tar. From this repository, run

```sh
bun install --frozen-lockfile
bun run dev
```

Open the local URL printed by Vite. Run `bun run test` for the Vitest suite and
`bun run build` to type-check the project and build the static site in `dist/`.
Dev, test and build verify the checked-in Manafish files against `manafish.lock.json`.
Run `bun run check` for the complete CI suite, including Oxfmt and type-aware Oxlint.
Use `bun run fmt` to format local changes.
A standalone checkout includes everything needed after dependency installation.

## First dive

Select **Launch ROV** or press **Enter** to release Manafish into the swell.
The scripted drop follows the vehicle through the surface, passes through a cutaway of the
electronics housing and lines up with the camera port. Control passes to you at 6 m
with both holds off. The launch always plays through. Press **Esc** or tap pause to return to the launch screen.
**Resume dive** keeps the vehicle and cable where you left them. **New dive**
plays the drop again. By default, each dive starts at a random open-water position.
The wrecks, caves and animal routes stay in place between dives.
The browser saves the pilot profile and discoveries locally. Each new dive
starts with a fresh vehicle state, cable and launch point.

Press **U** to level the ROV and **O** to hold depth. You can still drift
sideways in the current. Shallow shelves drop into connected channels
up to about 111 m deep in the northern trough. You can reach every discovery
within the simulator’s 100 m housing limit.
Silt settles in the shallows around the ruins. Climb a few metres to
see farther. Green plankton-rich banks, blue Atlantic water and pale
turquoise reef water blend into the open sea as you travel.
In deep water, use the lights and watch the cable tension and depth reading.
A depth target below the bottom cannot move the hull through the seabed.

The simulator is tuned for about an hour of driving with factory settings
and the lights on. Sustained thrust on several axes drains the pack faster.
Ease off the thrusters or press **F** to switch off the lights and save
power. Warnings appear at 30%, 15% and 5%. Leave time to get out of a cave
and climb to the surface.

Surface anywhere, pause and choose **Swap battery** to keep exploring on
the same dive. Within 30 cm of the waves, the crew will also replace an
empty pack automatically. The pause screen shows remaining charge even
if you change the voltage calibration of the pilot display.

If the battery runs out underwater, the lights fade and the thrusters coast
to a stop. The other way to lose the vehicle is to stay deeper than 100 m
for four consecutive seconds. A warning appears at 97 m. Return to 100 m
or shallower in time and the pressure warning clears. Otherwise the camera
port cracks and water floods the housing. These limits and the sinking trim
are simulator effects. They do not establish a depth rating for Manafish.

When the signal fails, the recording saves and control ends. An exterior
camera follows the tethered ROV as it sinks, then fades back to the launch
screen. Review the dive report, map and log or choose **New dive** to start
with a fresh pack at a random launch point.

Follow the debris, shoals and mooring lines. Frame part of a wreck or structure
within 9.5 m of the camera to log it. Wildlife passes return on a loop.
Watch for tight balls of silver fish in open water. Hang back to see
hunters cut through them, or drive through and watch the shoal part and regroup.
Most species register within 8 m. Get within 5 m of a sixgill shark,
4 m of a turtle or 3.2 m of a black seadevil. The first sighting of
each of the 15 featured species earns a wildlife achievement and counts toward the overall total.
Give giant squid room. Hold a bright beam on one from close range and it
will jet away, leaving a cloud of ink. Back out or wait for the water to clear.
The two main reefs and hidden chambers unlock as you enter them.
Your first cave discovery starts a separate count for the ten finds in the
cave system. These count toward the same 54 discoveries. Dive clues
focus on the remaining cave finds while you explore inside.
Closer to the bottom, watch for crabs walking sideways, sea stars, urchins
and anemones moving in the current. These small animals live across the
survey. The log tracks reef visits and larger animals.
**Dive log → Finds** lists only your discoveries,
with links to the real places that inspired them.

Turn on **Dive hints** on the launch or pause screen for a live clue in
the camera view. Turn until the arrow points up, then follow the approximate
bearing, distance and depth. The clue tells you what to look for and updates
as you move. Logging the find gives you a new lead. Hints stay on for new
dives until you switch them off or reload the simulator.

Open **Dive map** from the pause menu to see your track, heading and the
seabed around your route. Drag to pan, zoom with the buttons or mouse wheel,
and select a pin for distance, compass bearing and depth. **All finds**
includes previously discovered sites and first sightings of wildlife.
An animal can move away from its pin. For wildlife logged before the map
was added, the next sighting supplies the pin. Each new dive clears the
route and launch point while keeping the discoveries.
If browser storage is blocked, changes last for the current session.

### Revisiting a find

Choose **New dive here** under **Dive log → Finds** or select a pin on the
**Dive map** and use the same button. This ends any paused dive and starts
the full surface launch with a fresh battery. The tender drops the ROV above
the find, in nearby clear water or through a connected cave opening.
Wildlife visits use your first sighting. Animals keep moving, so you may
have to wait for another pass. Older logs without a sighting position use
a point on the animal’s route. The choice applies to one dive only.

**Dive log → Stats** shows time, distance and maximum depth for the current
dive, along with your overall dive count, distance, greatest depth, longest
dive and discovery counts. The log keeps the best view of each find in this
browser’s IndexedDB. Select a photo to enlarge or download it. The manual
shutter still saves the full feed.

### Wreck inspection

Approach a clear window or door level and slow. Look back at the opening
before turning into a side passage.
Close to a silty deck, hard thrust can obscure the view. Ease off and let
the current carry the sediment away.

Stop inside, take a photo with **P** and retrace your approach.
If you emerge through a different window, the line can remain
threaded through both frames. Open **Esc → Dive map → Centre on ROV** to
see the routed section in yellow. The dots show bends as viewed from above.
**Settings → General** also shows how much line is under cover.

### Camera and controls

In open water, hold **Space** to surface. Waves can wash over the lens as the ROV bobs.
Water drains off the glass and leaves beads that refract the view. Hold
**Left Shift** to dive again. Photos and recordings include the wet lens.

All driving uses the onboard camera. **View** switches between Piloting,
Viewing and your saved layouts. It can also hide the instruments.

The original score, *Sounding*, starts on the first click, tap or keypress.
The music crossfades between open water, shallow shelves, wrecks, caves and
deep channels. Its rhythm responds to thruster effort.
Press **M** to mute it. The launch screen also has controls, settings and the dive log.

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

**Dive conditions** changes light and swell for the session. Choose Daylight,
Calm morning, Sunset, Passing squall or Moonlight. **Underwater sounds**
switches the simulated hydrophone independently of the music.

On touchscreens, use the move and turn sticks and the heave and roll sliders.
Gamepads are off by default. Press a gamepad button so the browser can detect
it, then choose the controller in Settings. The simulator’s standard preset maps
movement to the left stick, yaw and pitch to the right stick, dive and rise to
LT and RT, and roll to LB and RB. In **Controls**, select a binding and hold
a key or move a controller input for half a second. Start and end values
set the usable range and direction. Each controller has its own bindings.
Touch settings include stick size, left/right swap and hiding the controls
while a selected gamepad is connected.

- **Appearance** sets the colour mode, theme and language. Choose English or
  Norwegian Bokmål. Applying a language reloads the simulator. Save any
  recordings and CSV files first. Some historical descriptions remain in English.
- **View** edits the 64 × 48
  instrument grid. Duplicate a layout with **+**, drag instruments or use
  arrow keys, then choose sizes and anchors. Delete removes the selection.
  The attitude indicator has Scientific, Classic and 3D model styles.
- **Model** sets the filament colour and material for the body, accents,
  thruster holders and propellers. Drag the preview to rotate it. The launch,
  exterior camera and 3D attitude indicator use the same model and colours.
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

## Keeping the simulator in sync

The desktop app owns a private SolidJS source package, `@manafishrov/cockpit`.
The simulator ships a pinned copy in `vendor/cockpit.tgz` and extracts it into
`.cockpit/` during setup. Edit the original app sources and refresh the package
to change shared behaviour. The simulator builds those sources with Tailwind
and `@manafishrov/ui`. No registry publish or desktop installation is required.

`src/virtual/` connects the app’s keyboard, gamepad and touch controls, settings
forms and camera overlay to the simulated vehicle. The app’s 60 Hz input loop
drives the controller. The simulator publishes readings and health through the
app’s capability stores. The shared editor can place those readings on the
live feed. Browser storage and file downloads take the place of Tauri services.
Zod validates imports and vehicle settings before applying them to a dive.
The launch menu, journal and chart use SolidJS. Three.js owns the world and
the camera, independently of UI rendering.

`manafish.lock.json` records the source commits and SHA-256 hashes of the imported
files. Change shared code in its source repository. To refresh everything, place
clean checkouts of `app`, `firmware` and `mcu-firmware` beside `simulator`, check
out the commits you want to use, install Nix with flakes enabled, then run
`bun run sync` in `simulator`. It packs the app from its committed Git tree,
imports the model, English messages and Rust keyboard defaults, exports the Pi’s
`RovConfig` defaults to `src/factory.json`, rebuilds and verifies the controller,
then runs the full simulator checks. Review the diff and commit the
updated files together with the lockfile. Use `bun run check:upstream` to check
the local files and adjacent revisions without updating anything.

To update only the controller, obtain the matching `.wasm` and `.json` files
from the same trusted MCU build. Keep them together with the same base name.
This path works without Nix or adjacent repositories.

```sh
bun run sync:controller /path/to/controller-vX.Y.Z.wasm
bun run test
bun run build
```

The importer checks the source revision format, SHA-256 digest, interface version
and parameter count. The digest checks that the files match each other. It cannot
authenticate the publisher.

## Flight controller

The browser runs the same C control loop as the Pico. The MCU repository owns
the WebAssembly adapter in `scripts/wasm/` and the `make controller-wasm` target.
The build compares 1,000 samples with a native C run, then repeats after reset.
Only the control loop and adapter run in WebAssembly. The browser supplies
simulated sensors and hull physics. USB, the Pico SDK and device drivers stay
out of the browser build.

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
depths are compressed independently. The wrecks combine custom geometry and survey models.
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
  lies keel up off Askholmene in the Oslofjord. The 206 m model follows
  the [recorded depth profile](https://riksantikvaren.no/fredninger/blucher/),
  from the raised stern near 60 m to the buried bow at 90 m.
- The [RMS Titanic](https://www.noaa.gov/rms-titanic) bow section and the
  [USS Oriskany](https://floridapanhandledivetrail.com/Ships/Oriskany)
  artificial reef measure about 129 × 28 m and 278 × 59 m in the simulator.
  The Titanic bow rests on a 95 m bed. Two open hatches lead into a common
  hold. Oriskany has an open hangar and a multi-level island. The interiors,
  openings and furniture are interpretations for practice. There are no full
  survey scans of these two ships or Blücher in the simulator.
- Great Lakes references from NOAA include [Ishpeming](https://thunderbay.noaa.gov/shipwrecks/ishpeming.html),
  [City of Alpena](https://thunderbay.noaa.gov/shipwrecks/city-of-alpena.html)
  and [Marine City](https://thunderbay.noaa.gov/shipwrecks/marine_city.html).
- The [Kyrenia](https://nauticalarch.org/projects/kyrenia-shipwreck-excavation/)
  and [Uluburun](https://nauticalarch.org/projects/uluburun-late-bronze-age-shipwreck-excavation/)
  excavations inspired the amphoras and copper cargo. The full list of
  location references is in `src/atlas.ts`.

### Third-party models

The files in `public/surveys/` load locally on approach. The models were
simplified, oriented and resized for the scene. Retained textures were
converted to WebP. The Sunderland and Thunderhawk also have coarse meshes
in `src/surveyHulls.json` for collision and display while loading.

| Asset | Source and use | Licence for the asset |
| --- | --- | --- |
| `sund` | Blueye Robotics, [Short Sunderland](https://zenodo.org/records/10327701). The surveyed nose and cockpit at Munkholmen join custom wings and tail. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `th` | Scott Sorset, BOEM Archaeology, [Thunderhawk Wreckage 15572, v3.0](https://zenodo.org/records/10267257). Photogrammetry from NOAA Okeanos Explorer, Deep Discoverer, EX1803 dive 02, fitted to the local seabed. | [CC BY-NC-SA 2.0](https://creativecommons.org/licenses/by-nc-sa/2.0/) |
| `bow` | Marco A via cklein, [Titanic Wreck](https://zenodo.org/records/10346474). Recoloured foredeck fittings from a reconstruction. The hull, bridge, decks and holds are custom geometry. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `star` | Scan-the-World, [Blue Sea Star](https://zenodo.org/records/21693048). Recoloured and instanced on the reef. | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |
| `coral` | tyjajack, [Coral](https://zenodo.org/records/10346038). Digitised specimen repeated at different scales. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `amph` | Global Digital Heritage, [Storage Amphora](https://zenodo.org/records/21290819). A laser scan of a reconstructed Sicilian vessel, Museo Archeologico di Aidone 57-3113, used for comparison at Kyrenia. | [CC BY-NC 1.0](https://creativecommons.org/licenses/by-nc/1.0/) |
| `rock` | Vladimir.Blokhin, [Rocks scan](https://zenodo.org/records/10349594). Stone Tomb, Ukraine, shaped to the seabed near the bronze cargo. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

The University of Catania and CVAST at the University of South Florida
collected the amphora data with Fondazione Bruno Kessler. Mariarita Sgarlata
and Herbert Maschner led the project with support from the Villa Romana
del Casale and Museo Archeologico di Aidone. Global Digital Heritage
processed the data. The Hitz Foundation funded the work.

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
  the headland or inside a structure. The free span has a 190 m limit.
  At an overhead obstruction, the tender feeds extra line through the
  approach. The line can bend around frames and pulls toward the last bend.
  Normal pull is capped at 2.5 N. These are simulator settings.
  Turning toward the tender can bring the cable into the onboard camera view.
- The collision envelope rotates with the ROV. Its approximate dimensions
  are 38 cm wide, 11 cm high and 37 cm long, based on the app model.
  Rolling onto one side changes which gaps the vehicle can pass through.
- Effective mass (5.8 kg), drag, buoyancy, thrust and tether
  properties are estimates. The hull and line collide with the main wreck
  surfaces, cave walls and simplified reef shapes. Small fittings and rigging
  are decorative. The simulation omits knots and propeller entanglement. Treat speeds, loads and
  stopping distances as practice feedback until calibrated against dive data.

The simulation and controls are independent of the scene. The seafloor and rock
positions live in `src/terrain.ts`, shared by contact detection and rendering.
Water and marine life are in `src/ocean.ts`, `src/water.ts`, `src/reefLife.ts`,
`src/seabedLife.ts`, `src/jellies.ts`, `src/wildlife.ts`, `src/grotto.ts`, `src/caverns.ts` and `src/caveLife.ts`.
The launch camera is in `src/launch.ts` and its menu is in `src/home/LaunchMenu.tsx`.
The wrecks, underwater
structures and debris are in `src/wrecks.ts`, `src/sites.ts` and `src/trails.ts`.
Discovery tracking is in `src/discoveries.ts`. The log and statistics are in
`src/journal.tsx` and `src/stats.ts`. The map and its route samples are in
`src/chart.tsx` and `src/track.ts`.

## License

The simulator code is AGPL-3.0-or-later. See [LICENSE](LICENSE).
Third-party models, textures and terrain retain their separate terms above.
Some model licences restrict commercial use or require sharing adaptations
under the same licence.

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

## License

[AGPL-3.0-or-later](LICENSE)

<details>
<summary>Third-party assets and credits</summary>

These assets retain their own licenses. We simplified and repositioned the
models, adjusted their scale and converted textures to WebP.

| Model | Creator | License |
| --- | --- | --- |
| [Short Sunderland](https://zenodo.org/records/10327701) | Blueye Robotics | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Thunderhawk Wreckage 15572, v3.0](https://zenodo.org/records/10267257) | Scott Sorset, BOEM Archaeology. NOAA Okeanos Explorer, Deep Discoverer, EX1803 dive 02 | [CC BY-NC-SA 2.0](https://creativecommons.org/licenses/by-nc-sa/2.0/) |
| [Titanic Wreck](https://zenodo.org/records/10346474) (recoloured foredeck fittings) | Marco A via cklein | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Blue Sea Star](https://zenodo.org/records/21693048) (recoloured) | Scan-the-World | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |
| [Coral](https://zenodo.org/records/10346038) | tyjajack | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Storage Amphora](https://zenodo.org/records/21290819) | Global Digital Heritage | [CC BY-NC 1.0](https://creativecommons.org/licenses/by-nc/1.0/) |
| [Rocks scan](https://zenodo.org/records/10349594) | Vladimir.Blokhin | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

Mariarita Sgarlata and Herbert Maschner led the amphora survey by the
University of Catania, CVAST at the University of South Florida and Fondazione
Bruno Kessler, with support from Villa Romana del Casale and Museo Archeologico
di Aidone. The Hitz Foundation funded the work.

We adapted [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)
from AWS (12 December 2026). [Terrain sources](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
include NOAA ETOPO1 and USGS 3DEP, GMTED2010 and SRTM.

Poly Haven (CC0) provided [Cliff Side](https://polyhaven.com/a/cliff_side),
[Gravelly Sand](https://polyhaven.com/a/gravelly_sand) and Greg Zaal and Jarod
Guest’s [Aristea Wreck (Pure Sky)](https://polyhaven.com/a/aristea_wreck_puresky).

</details>

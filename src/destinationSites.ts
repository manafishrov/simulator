// Cartographic centres are points in open water at the intended inspection
// depth. The much larger footprints keep drops and boulders out of the sites.
export const destinationSites = [
  { id: 'rorbu', x: 148, z: -160, y: -14, radius: 8, bed: -17, range: 21 },
  { id: 'bridge', x: 133, z: 131, y: -26, radius: 7, bed: -30, range: 22 },
  { id: 'marble', x: -200, z: 168, y: -22, radius: 8, bed: -28, range: 23 },
  { id: 'basalt', x: 185, z: -48, y: -15, radius: 7, bed: -22, range: 22 },
  { id: 'lostforest', x: -151, z: 157, y: -9, radius: 7, bed: -15, range: 18 },
  { id: 'kelpwoods', x: -203, z: -67, y: -11, radius: 9, bed: -19, range: 22 },
  { id: 'graveyard', x: -146, z: -246, y: -19, radius: 9, bed: -23, range: 33 },
  { id: 'ice', x: 77, z: -248, y: -17, radius: 7, bed: -31, range: 30 },
] as const

export const destinationReferences = {
  rorbu: [
    'The drowned harbour',
    'Å, Lofoten, Norway',
    'The red cabins in this fictional harbour are based on the rorbuer where seasonal fishing crews stayed in Lofoten.',
    'https://www.museumnord.no/en/our-venues/norsk-fiskevaersmuseum/',
  ],
  bridge: [
    'The broken crossing',
    'Lake Murray, South Carolina',
    'An old bridge still stands beneath Lake Murray. The broken span and the car below it are imagined details for this dive.',
    'https://www.onlyinyourstate.com/south-carolina/underwater-bridge-sc',
  ],
  marble: [
    'The marble works',
    'Dorset, Vermont',
    'The flooded Dorset quarry inspired these pale, stepped cuts. Look for an abandoned dive set by the winch.',
    'https://dorsetquarry.com/',
  ],
  basalt: [
    'The basalt gorge',
    'Staffa, Scotland',
    'Cooling lava fractured into the columns that frame Fingal’s Cave. Here a narrow channel divides two flows.',
    'https://www.scottishgeologytrust.org/geology/51-best-places/isle-of-staffa/',
  ],
  lostforest: [
    'The sunken spruce forest',
    'Lake Kaindy, Kazakhstan',
    'A lake formed around a stand of spruce trees. Trunks that look bare above the water still have branches below.',
    'https://thisiskazakhstan.kz/en/nature/kaindy-lake-submerged-forest/',
  ],
  kelpwoods: [
    'The giant kelp forest',
    'Monterey Bay, California',
    'Gas bladders lift long blades toward the light. The forest provides food and shelter from the seabed to the canopy.',
    'https://montereybay.noaa.gov/science/characterization/kelp-forests.html',
  ],
  graveyard: [
    'The ghost fleet',
    'Mallows Bay, Maryland',
    'Rows of wooden hulls in the Potomac inspired this deeper ship graveyard. See which frames still hold their planking.',
    'https://sanctuaries.noaa.gov/mallows-potomac/shipwrecks/',
  ],
  ice: [
    'The blue vault',
    'McMurdo Sound, Antarctica',
    'The floating end of the Erebus Glacier inspired this ice tunnel. Light reaches the central chamber through a fracture in the roof.',
    'https://en.wikipedia.org/wiki/Erebus_Glacier_Tongue',
  ],
} as const

export const destinationHints = {
  rorbu: 'Find the gap between the piers. Look for red cabins with white trim and open doors.',
  bridge: 'Follow the broken guardrail down to a car on the bed below the missing span.',
  marble: 'Follow the pale steps down. A rusty winch stands on the lowest bench.',
  basalt: 'Look for narrow columns of dark rock on both sides of a winding channel.',
  lostforest: 'Look down between the bleached trunks. Stay clear of the lower branches.',
  kelpwoods: 'Follow the opening between the tall ribbons of kelp. Watch for seals in the canopy.',
  graveyard: 'Look for curved wooden ribs rising out of the sand on either side of a narrow lane.',
  ice: 'Approach from the north or south at 17 m. Follow the blue light under the ice.',
} as const

export function nearDestination(x: number, z: number, padding = 0) {
  return destinationSites.some((s) => (x - s.x) ** 2 + (z - s.z) ** 2 < (s.range + padding) ** 2)
}

export function destinationBed(x: number, z: number, bed: number) {
  for (const s of destinationSites) {
    const u = x - s.x,
      v = z - s.z
    if (Math.abs(u) > s.range + 17 || Math.abs(v) > s.range + 17) continue
    const distance = Math.hypot(u, v)
    const t = Math.max(0, Math.min(1, (s.range + 17 - distance) / 19))
    if (!t) continue
    const ripple = 0.088 * Math.sin(u * 0.76 + v * 0.2) + 0.076 * Math.sin(v * 0.6 + u * 0.51)
    let height: number = s.bed + ripple
    if (s.id === 'marble') {
      // Leave the central floor level, then blend up to meet each stone bench.
      height += Math.max(0, Math.min(14, (Math.max(Math.abs(u), Math.abs(v)) - 9) * 1.46))
    } else if (s.id === 'lostforest' || s.id === 'kelpwoods' || s.id === 'basalt') {
      height += 0.34 * Math.sin(0.38 * u) * Math.sin(0.29 * v)
    }
    // The quarry and forest share a slope. Blend both edges where they meet.
    bed += (height - bed) * t * t * (3 - 2 * t)
  }
  return bed
}

export const cabins = [
  { x: -8, z: -7, yaw: 0, paint: 0xd34f37 },
  { x: 2, z: -8, yaw: 0, paint: 0xb54834 },
  { x: 11, z: -5, yaw: -Math.PI / 2, paint: 0xd28b27 },
  { x: 10, z: 7, yaw: -Math.PI / 2, paint: 0xbc4933 },
] as const

export function insideCabin(p: { x: number; y: number; z: number }) {
  const s = destinationSites[0]
  if (p.y < s.bed + 1.55 || p.y > s.bed + 4.3) return false
  return cabins.some((c) => {
    const dx = p.x - s.x - c.x,
      dz = p.z - s.z - c.z
    return (
      Math.abs(dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw)) < 2.36 &&
      Math.abs(dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) < 3.36
    )
  })
}

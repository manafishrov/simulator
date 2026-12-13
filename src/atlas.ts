import depths from './depths.json' with { type: 'json' }

// One continuous seabed, with overlapping tether coverage at each mooring.
// The source tiles are compressed horizontally and vertically for ROV scale.
export const moorings = [
  { name: 'Kelp channel', x: 0, z: 0 },
  { name: 'Western canyon', x: -163, z: 18 },
  { name: 'Northern rift', x: -8, z: -183 },
  { name: 'Southern peak', x: -3, z: 179 },
]

function relief(grid: number[], u: number, v: number, scale: number) {
  const edge = Math.min(u,v,63-u,63-v)
  if (edge <= 0) return 0
  const x = Math.floor(u), z = Math.floor(v), k = x + 64*z
  const a = u-x, b = v-z
  const value = (1-b)*((1-a)*grid[k]+a*grid[k+1]) + b*((1-a)*grid[k+64]+a*grid[k+65])
  // Feather the sampled areas into the shelf along an irregular contour.
  // The inner portion keeps the surveyed heights and channel profiles.
  const rim = 32-Math.hypot(u-31.5,v-31.5)+1.4*Math.sin(u*.4+v*.21)+Math.sin(v*.53)
  const t = Math.max(0,Math.min(1,edge/7,rim/10))
  return value*scale*t*t*(3-2*t)
}

export function bathymetry(x: number, z: number) {
  return relief(depths.monterey, (x+325)/4, (z+205)/5, .013)
    + relief(depths.atlantic, (x+157)/5, (z+347)/4, .0055)
    + relief(depths.hawaii, (x+103)/6, (z-49)/4, .005)
}

export const references = {
  kystbas: ['M/S Kystbas','Askøy, Norway','Fishing boat lost in 2002. Look for the red hull and stern gantry.','https://www.dykking.no/nyheter/2857-m-s-kystbas-ved-askoybroen'],
  kraft: ['D/S Kraft','Karmsundet, Norway','A steam tug with a tall funnel and an aft towing drum.','https://www.dykking.no/nyheter/1210'],
  sunderland: ['Short Sunderland Mk III','Munkholmen, Trondheim','This four-engine flying boat sank off Trondheim in 1945.','https://dykking.no/nyheter/5264-unikt-flyvrak-ved-munkholmen-2023'],
  kyrenia: ['Kyrenia merchantman','Kyrenia, Cyprus','A sponge diver spotted a mound of amphoras above a Greek merchant ship.','https://nauticalarch.org/projects/kyrenia-shipwreck-excavation/'],
  ishpeming: ['Ishpeming','Lake Huron, Michigan','The lower hull, mast steps and centreboard trunk survive from this three-masted schooner.','https://thunderbay.noaa.gov/shipwrecks/ishpeming.html'],
  alpena: ['City of Alpena','Lake Huron, Michigan','This tug burned in 1880. Its overturned hull conceals a four-bladed propeller.','https://thunderbay.noaa.gov/shipwrecks/city-of-alpena.html'],
  marine: ['Marine City','Lake Huron, Michigan','The boiler and machinery mark the remains of a wooden paddle steamer.','https://thunderbay.noaa.gov/shipwrecks/marine_city.html'],
  uluburun: ['Uluburun cargo','Kaş, Türkiye','Copper ingots shaped like oxhides were stacked aboard a Bronze Age trading vessel.','https://nauticalarch.org/projects/uluburun-late-bronze-age-shipwreck-excavation/'],
  whale: ['Whale fall','Monterey Bay, California','Bones on the seabed support communities of scavengers and bone-eating worms.','https://www.mbari.org/news/fleshing-out-the-life-histories-of-dead-whales/'],
  vents: ['Lost City chimneys','Atlantis Massif, Atlantic','Pale carbonate spires grow around alkaline vents on the Mid-Atlantic Ridge.','https://www.whoi.edu/press-room/news-release/whoi-scientists-and-engineers-explore-lost-city-in-the-atlantic/'],
  cenote: ['Twin windows','Dos Ojos, México','Sunlight pours through gaps in the limestone over flooded stalactite galleries.','https://www.padi.com/dive-site/mexico/cenote-dos-ojos-4/'],
  limestone: ['Hanging gardens','Great Blue Hole, Belize','A flooded cave preserves stalactites that grew when the limestone was above water.','https://www.travelbelize.org/attraction/blue-hole/'],
  bloom: ['Jellyfish chamber','Jellyfish Lake, Palau','The sheltered bloom here draws on the marine lake of Eil Malk.','https://coralreefpalau.org/research/marine-lakes/jellyfish-lake-conditions-and-forecast/'],
  canyon: ['Canyon axis','Monterey Canyon, California','Submarine channels carry sediment down from the coast into deep water.','https://www.mbari.org/know-your-ocean/monterey-canyon/'],
  summit: ['Submerged summit','Kamaʻehuakanaloa, Hawaiʻi','The summit of this submarine volcano lies nearly a kilometre below the waves.','https://www.usgs.gov/volcanoes/kama%E2%80%98ehuakanaloa'],
} as const
export type Discovery = keyof typeof references

import { destinationReferences } from './destinationSites.ts'
import depths from './depths.json' with { type: 'json' }

function relief(grid: number[], u: number, v: number, scale: number) {
  const edge = Math.min(u, v, 63 - u, 63 - v)
  if (edge <= 0) return 0
  const x = Math.floor(u),
    z = Math.floor(v),
    k = x + 64 * z
  const a = u - x,
    b = v - z
  const value =
    (1 - b) * ((1 - a) * grid[k] + a * grid[k + 1]) +
    b * ((1 - a) * grid[k + 64] + a * grid[k + 65])
  const rim =
    32 - Math.hypot(u - 31.5, v - 31.5) + 1.4 * Math.sin(u * 0.4 + v * 0.21) + Math.sin(v * 0.53)
  const t = Math.max(0, Math.min(1, edge / 7, rim / 10))
  return value * scale * t * t * (3 - 2 * t)
}

export function bathymetry(x: number, z: number) {
  return (
    relief(depths.monterey, (x + 325) / 4, (z + 205) / 5, 0.013) +
    relief(depths.atlantic, (x + 157) / 5, (z + 347) / 4, 0.0055) +
    relief(depths.hawaii, (x + 103) / 6, (z - 49) / 4, 0.005)
  )
}

export const references = {
  ...destinationReferences,
  thunderhawk: [
    'Thunderhawk wreck',
    'Gulf of Mexico',
    'NOAA’s Deep Discoverer photographed these timbers in 2018. The surviving hull is about the size of a lifeboat. Look for the broken frames in the sediment.',
    'https://zenodo.org/records/10267257',
  ],
  humpback: [
    'Humpback whale',
    'North Atlantic',
    'Broad flippers and a distinctive tail mark this long-distance migrant. Give it room to surface.',
    'https://www.fisheries.noaa.gov/species/humpback-whale',
  ],
  seal: [
    'Harbour seal',
    'Monterey Bay, California',
    'A round head emerges between the kelp blades. Harbour seals use their sensitive whiskers to track prey.',
    'https://www.fisheries.noaa.gov/species/harbor-seal',
  ],
  octopus: [
    'Giant Pacific octopus',
    'North Pacific',
    'Look into the crevice after the animal retreats. Shells discarded outside can give a den away.',
    'https://www.montereybayaquarium.org/animals/animals-a-to-z/giant-pacific-octopus',
  ],
  kystbas: [
    'M/S Kystbas',
    'Askøy, Norway',
    'Fishing boat lost in 2002. Look for the red hull and stern gantry.',
    'https://www.dykking.no/nyheter/2857-m-s-kystbas-ved-askoybroen',
  ],
  kraft: [
    'D/S Kraft',
    'Karmsundet, Norway',
    'A steam tug with a tall funnel and an aft towing drum.',
    'https://www.dykking.no/nyheter/1210',
  ],
  sunderland: [
    'Short Sunderland Mk III',
    'Munkholmen, Trondheim',
    'Blueye Robotics surveyed the nose of this flying boat near Trondheim. The wings and tail are reconstructed.',
    'https://dykking.no/nyheter/5264-unikt-flyvrak-ved-munkholmen-2023',
  ],
  kyrenia: [
    'Kyrenia merchantman',
    'Kyrenia, Cyprus',
    'A sponge diver spotted a mound of amphoras above a Greek merchant ship.',
    'https://nauticalarch.org/projects/kyrenia-shipwreck-excavation/',
  ],
  ishpeming: [
    'Ishpeming',
    'Lake Huron, Michigan',
    'The lower hull, mast steps and centreboard trunk survive from this three-masted schooner.',
    'https://thunderbay.noaa.gov/shipwrecks/ishpeming.html',
  ],
  alpena: [
    'City of Alpena',
    'Lake Huron, Michigan',
    'This tug burned in 1880. Its overturned hull conceals a four-bladed propeller.',
    'https://thunderbay.noaa.gov/shipwrecks/city-of-alpena.html',
  ],
  marine: [
    'Marine City',
    'Lake Huron, Michigan',
    'The boiler and machinery mark the remains of a wooden paddle steamer.',
    'https://thunderbay.noaa.gov/shipwrecks/marine_city.html',
  ],
  uluburun: [
    'Uluburun cargo',
    'Kaş, Türkiye',
    'A Bronze Age cargo of copper and blue glass lies between broken timbers. Look for the holes in the stone anchors.',
    'https://nauticalarch.org/projects/uluburun-late-bronze-age-shipwreck-excavation/',
  ],
  whale: [
    'Whale fall',
    'Monterey Bay, California',
    'Bones on the seabed support communities of scavengers and bone-eating worms.',
    'https://www.mbari.org/news/fleshing-out-the-life-histories-of-dead-whales/',
  ],
  vents: [
    'Lost City chimneys',
    'Atlantis Massif, Atlantic',
    'Follow rising bubbles to the pale carbonate spires. Look for orange patches on the lower terraces.',
    'https://www.whoi.edu/press-room/news-release/whoi-scientists-and-engineers-explore-lost-city-in-the-atlantic/',
  ],
  espelho: [
    'Mirror Reef',
    'Baixa do Espelho, Azores',
    'Schools of silver salema porgies with fine golden stripes pass over the rocky reef off São Miguel.',
    'https://dive.visitazores.com/en/divespots/baixa-do-espelho',
  ],
  molasses: [
    'The coral garden',
    'Molasses Reef, Florida Keys',
    'Ridges of boulder coral run out from the reef, separated by narrow channels of sand.',
    'https://floridakeys.noaa.gov/zones/spas/molasses.html',
  ],
  cathedral: [
    'The silver cathedral',
    'El Pit, Quintana Roo, México',
    'A shaft of sunlight cuts through the roof of El Pit. Here a school of silver fish turns in the light above a second, deeper passage.',
    'https://travel.padi.com/es/viaje-buceo/yucatan-peninsula/cenote-the-pit-dos-ojos-grotduiken-17119/',
  ],
  organ: [
    'The stone organ',
    'Dan’s Cave, Abaco, Bahamas',
    'Columns and delicate hanging formations fill the flooded passages of Dan’s Cave. Here the pillars reach from floor to ceiling across a twenty-metre drop.',
    'https://www.bahamascaves.com/exploration/dans-cave/',
  ],
  fireflies: [
    'Sea fireflies',
    'Western Caribbean Sea',
    'In shallow Caribbean seagrass, tiny crustaceans called ostracods flash blue courtship signals. This chamber imagines their display far underground. Hold still and watch the pulses spread.',
    'https://ocean.si.edu/ocean-life/invertebrates/you-light-my-world',
  ],
  brine: [
    'The black lake',
    'Hidalgo Basin, Gulf of Mexico',
    'Dense brine gathers in hollows on the seabed. At Hidalgo Basin, explorers found mussels and bacterial mats around a small pool. This cavern imagines a much larger one.',
    'https://oceanexplorer.noaa.gov/multimedia/daily-image-media-20211002/',
  ],
  gypsum: [
    'Forest of glass',
    'Naica, Chihuahua, México',
    'Giant gypsum crystals grew in hot water beneath Naica. Some of the largest single crystals measured eleven metres long.',
    'https://boletinsgm.igeolcu.unam.mx/bsgm/index.php/component/content/article/313-sitio/articulos/cuarta-epoca/5901/1535-5901-5-garcia',
  ],
  ochre: [
    'Hands in the dark',
    'Cosquer Cave, Marseille, France',
    'An underwater tunnel leads to the surviving dry chamber at Cosquer. Its Ice Age hand stencils and animal art inspired this flooded gallery.',
    'https://archeologie.culture.gouv.fr/archeo-sous-marine/en/cosquer-cave',
  ],
  canoe: [
    'The hidden dugout',
    'San Andrés, Yucatán, México',
    'Archaeologists found a small wooden Maya canoe preserved inside a cenote. It was only 1.6 metres long.',
    'https://www.gob.mx/cultura/prensa/arqueologos-localizan-canoa-prehispanica-en-un-cenote-durante-proyecto-del-tren-maya?idiom=es-MX',
  ],
  sparks: [
    'A sea of stars',
    'Mosquito Bay, Vieques, Puerto Rico',
    'Light from tiny organisms traces movement in the bay at night. This sheltered passage borrows that effect. Turn off the lamps and move through it.',
    'https://www.discoverpuertorico.com/article/virtual-tour-through-puerto-ricos-natural-wonders',
  ],
  angelita: [
    'The underwater river',
    'Cenote Angelita, México',
    'Fallen branches break the surface of a sulphide cloud about 30 metres down. The cloud marks the boundary between layers of water.',
    'https://www.cenoteangelita.com/cenote_maps.htm',
  ],
  fossil: [
    'The lost gomphothere',
    'Hoyo Negro, México',
    'Divers found the bones of an extinct relative of elephants in a pit that flooded after the last ice age.',
    'https://hoyonegro.ucsd.edu/',
  ],
  cenote: [
    'Twin windows',
    'Dos Ojos, México',
    'Sunlight pours through gaps in the limestone over flooded stalactite galleries.',
    'https://www.padi.com/dive-site/mexico/cenote-dos-ojos-4/',
  ],
  limestone: [
    'Hanging gardens',
    'Great Blue Hole, Belize',
    'A flooded cave preserves stalactites that grew when the limestone was above water.',
    'https://www.travelbelize.org/attraction/blue-hole/',
  ],
  bloom: [
    'Jellyfish chamber',
    'Jellyfish Lake, Palau',
    'The sheltered bloom here draws on the marine lake of Eil Malk.',
    'https://coralreefpalau.org/research/marine-lakes/jellyfish-lake-conditions-and-forecast/',
  ],
  locomotives: [
    'The lost locomotives',
    'Long Branch, New Jersey',
    'Divers found two steam locomotives standing side by side on the Atlantic seabed.',
    'https://njmt.org/files/2022/01/SunkenLocoInfoArticles.pdf#page=2',
  ],
  aquarius: [
    'Aquarius Reef Base',
    'Conch Reef, Florida Keys',
    'Researchers live and work inside this underwater laboratory. A buoy at the surface supplies air and power.',
    'https://environment.fiu.edu/aquarius/about/',
  ],
  curon: [
    'The drowned village',
    'Lake Resia, Italy',
    'The Romanesque tower of old Curon rises above Lake Resia. The bells were removed before the valley flooded.',
    'https://www.italia.it/en/south-tyrol/things-to-do/curon-and-the-sunken-bell-tower',
  ],
  alvin: [
    'DSV Alvin',
    'Galápagos Rift, Pacific',
    'In 1977, scientists diving in Alvin found communities living around hot springs on the ocean floor.',
    'https://www.whoi.edu/feature/history-hydrothermal-vents/discovery/1977.html',
  ],
  heracleion: [
    'Guardians of the temple',
    'Thonis-Heracleion, Egypt',
    'Archaeologists recovered colossal statues of a king and queen from this submerged port in the Nile Delta.',
    'https://www.franckgoddio.org/projects/sunken-civilizations/heracleion/interactive-maps/important-objects/',
  ],
  titanic: [
    'RMS Titanic',
    'North Atlantic, off Newfoundland',
    'The liner broke apart in 1912. This reconstruction of the bow rests in a channel shallow enough for Manafish to reach.',
    'https://www.noaa.gov/rms-titanic',
  ],
  blucher: [
    'Blücher',
    'Drøbaksundet, Oslofjord',
    'The German cruiser sank on 9 April 1940. Its upturned hull lies off Askholmene, with the stern high above the buried bow. The wreck is a protected war grave.',
    'https://www.kystverket.no/oljevern-og-miljoberedskap/skipsvrak/blucher/',
  ],
  oriskany: [
    'USS Oriskany',
    'Pensacola, Florida',
    'The retired aircraft carrier became an artificial reef in 2006. Its island rises above a long angled flight deck.',
    'https://floridapanhandledivetrail.com/Ships/Oriskany',
  ],
  sixgill: [
    'Bluntnose sixgill shark',
    'Puget Sound, Washington',
    'Six gill slits on each side of the head give this deep-water shark its name. Researchers have seen it beneath Seattle Aquarium’s pier.',
    'https://www.seattleaquarium.org/stories/the-seattle-aquariums-exciting-research-initiative-focused-on-the-ancient-elusive-sixgill-shark/',
  ],
  dragonfish: [
    'Dragonfish',
    'Monterey Bay, California',
    'A dangling light lures prey within reach of needle-like teeth. Watch for a moving glint below the jaw and a row of lights along the flank.',
    'https://www.mbari.org/animal/dragonfish/',
  ],
  atolla: [
    'Deep-sea crown jelly',
    'Monterey Canyon, California',
    'When disturbed, Atolla sends a wave of blue light around its red bell. Look for a single long tentacle trailing behind. In the wild these jellies live much deeper than this dive.',
    'https://www.mbari.org/animal/deep-sea-crown-jelly/',
  ],
  girdle: [
    'Venus’s girdle',
    'Caribbean Sea',
    'This transparent ribbon is a comb jelly. Its beating combs split light into shifting colours, while a disturbance can trigger a blue glow.',
    'https://caribreef.org/reef-fish-guide/invertebrates/venus-girdle',
  ],
  seadevil: [
    'Black seadevil',
    'Monterey Canyon, California',
    'The anglerfish draws prey to a luminous lure above its mouth. A research ROV filmed one about 580 metres down in Monterey Canyon.',
    'https://www.mbari.org/news/amazing-black-sea-devil-anglerfish-observed-in-monterey-bay/',
  ],
  shark: [
    'Whale shark',
    'Ningaloo Coast, Australia',
    'A checkerboard of pale spots crosses the back of this filter feeder. Whale sharks gather off Ningaloo each year.',
    'https://whc.unesco.org/en/list/1369/',
  ],
  manta: [
    'Reef manta rays',
    'Hanifaru Bay, Maldives',
    'The rays unfurl two fins beside their mouths to funnel plankton as they feed.',
    'https://www.mantatrust.org/updates-on-adopted-manta-rays',
  ],
  turtle: [
    'Honu',
    'Kaloko-Honokōhau, Hawaiʻi',
    'Green sea turtles graze in the shallows along this stretch of volcanic coast.',
    'https://www.nps.gov/kaho/learn/nature/turtles.htm',
  ],
  squid: [
    'Giant squid',
    'Ogasawara Islands, Japan',
    'A camera crew filmed a living giant squid deep in the ocean off these islands.',
    'https://www.smithsonianmag.com/smart-news/elusive-giant-squid-captured-on-film-for-the-first-time-540930/',
  ],
  orca: [
    'Orca',
    'Puget Sound, Washington',
    'Researchers recognise individuals by their dorsal fins and the pale saddle patches just behind them.',
    'https://www.fisheries.noaa.gov/s3//dam-migration/fin_matching-508.pdf#page=3',
  ],
  dolphin: [
    'Bottlenose dolphin',
    'Sarasota Bay, Florida',
    'Scientists have followed generations of dolphin families in this bay for more than 50 years.',
    'https://sarasotadolphin.org/meet-dolphins/',
  ],
  hammerhead: [
    'Scalloped hammerhead',
    'Galápagos Marine Reserve, Ecuador',
    'Hundreds of these sharks can gather in a single school around the islands.',
    'https://galapagosconservation.org.uk/species/scalloped-hammerhead-shark/',
  ],
  sunfish: [
    'Ocean sunfish',
    'Monterey Bay, California',
    'The scalloped fringe at the back of a mola acts as a rudder. Its tall fins drive it through the water.',
    'https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/ocean-sunfish',
  ],
  oarfish: [
    'Oarfish',
    'Southern California',
    'A long red fin runs down the back of this ribbon-shaped fish. A specimen found off the coast in 2024 is preserved at Birch Aquarium.',
    'https://aquarium.ucsd.edu/exhibits/oarfish',
  ],
  tuna: [
    'Pacific bluefin tuna',
    'North Pacific Ocean',
    'These powerful swimmers keep water moving over their gills by swimming with their mouths open.',
    'https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/pacific-bluefin-tuna',
  ],
} as const
export type Discovery = keyof typeof references

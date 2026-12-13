import { traverse, bypass, inLowerCave } from './lowerCave.ts'
import { locale, t } from './i18n'
import { hintsNb } from './home/nb'
import { destinationHints } from './destinationSites.ts'
import type { Discovery } from './atlas.ts'
import { caveIds, caveProgress, landmarks, type Location } from './discoveries.ts'
import { cover, heightAt, wrecks } from './terrain.ts'
import { bearing } from './track.ts'
import type { createWildlife } from './wildlife.ts'

const hints: Record<Discovery, string> = {
  ...destinationHints,
  thunderhawk:
    'Follow the mooring down to splintered wooden ribs. Look for a bent post between the frames.',
  humpback: 'Look up for very long white flippers. Keep clear of the tail.',
  seal: 'Watch the lanes between the kelp blades for a pair of dark eyes.',
  octopus: 'Approach slowly. Look for arms curling over the rocks at the entrance to a den.',
  kystbas: 'Look for a red hull with a steel frame hanging over the stern.',
  kraft: 'Sweep the bottom for a tall funnel. Look behind it for a towing drum.',
  sunderland: 'Count the engines along a wing wider than the hull is long.',
  kyrenia: 'Follow the trail of clay jars to the timbers beneath them.',
  ishpeming: 'Look down for a long row of ribs poking through the sand.',
  alpena: 'Check the upturned hull for a four-bladed propeller.',
  marine: 'Follow the scattered machinery back to a steam boiler.',
  uluburun: 'Shine your lights on the cargo. Look for copper with four pointed corners.',
  whale: 'Follow the spine across the bottom to a skull as long as a car.',
  vents: 'Look for pale chimneys rising out of the dark.',
  espelho: 'Follow the flashes of gold and silver above the rocky ledge.',
  molasses: 'Slip into the sandy channels between the coral heads.',
  fireflies:
    'Take the southern tunnel. Switch off your lamps and look for waves of blue-green flashes.',
  organ: 'Look for golden columns in the lower chamber. Give the tether room to turn.',
  brine: 'Look below the stone arch for bubbles breaking through a dark lake.',
  cathedral: 'Slip under the limestone shelf. Follow the flashes of silver out over the drop.',
  gypsum: 'Take the northern fork from the school of silver fish. Look for blades in the light.',
  ochre: 'Follow the southern fork into the dark. Sweep your lamps across the far wall.',
  canoe: 'Look down through a small skylight in the southern gallery for a hollowed log.',
  sparks: 'Dive below the silver fish. Switch off your lamps and follow the blue sparks east.',
  angelita: 'Look for branches sticking out of a river of mist below the limestone.',
  fossil: 'Below the mist, follow the low passage west. Look for tusks on the floor.',
  cenote: 'Slip under the limestone and look up for two shafts of daylight.',
  limestone: 'Look up from inside the cave for stone teeth hanging from the roof.',
  bloom: 'Watch for translucent bells pulsing under a hole in the cave roof.',
  locomotives: 'Look for two rows of iron wheels standing side by side.',
  aquarius: 'Follow the lines down from a buoy to a room with round windows.',
  curon: 'Surface to spot a clock without hands. Follow the tower down to the steps.',
  alvin: 'Look for a small white hull with a pair of arms in the deep channel.',
  heracleion: 'Look for two faces rising above the sand.',
  titanic: 'Trace the rows of portholes to a bow split from its stern.',
  blucher: 'Follow the upturned keel uphill to three bare propeller shafts.',
  oriskany: 'Look for a tower on the edge of a long, flat deck.',
  sixgill: 'Sweep the dark water slowly. Count the slits behind the eye as it passes.',
  dragonfish: 'Look for a row of tiny lights moving as one. A lure hangs under the jaw.',
  atolla: 'Approach the red jelly slowly. Watch for a blue pulse around the bell.',
  girdle: 'Sweep your lights across the water to catch a ribbon of shifting colours.',
  seadevil: 'Try switching your lights off. Watch for one tiny, moving point of light.',
  shark: 'Watch for a broad shadow with a checkerboard of pale spots.',
  manta: 'Watch for a pair of wings banking through the water.',
  turtle: 'Look for slow strokes of two front flippers. Move close for a clear view.',
  squid: 'Watch for arms trailing behind a long, pointed mantle.',
  orca: 'Look for a tall dorsal fin and a patch of white behind the eye.',
  dolphin: 'Watch for a curved fin and a long beak coming out of a turn.',
  hammerhead: 'Watch for a silhouette with eyes at opposite ends of a wide, flat head.',
  sunfish: 'Watch for two tall fins moving together above and below a round body.',
  oarfish: 'Look for a ribbon of silver edged with a red fin.',
  tuna: 'Watch for a burst of speed and a crescent tail.',
}

type Animal = ReturnType<typeof createWildlife>['animals'][number]
type Lead = Location & { id: Discovery; animal?: Animal }

const sites: Lead[] = [
  ...landmarks,
  ...wrecks.map((s) => ({
    ...s,
    y: Math.min(
      -2,
      s.y + (s.id === 'oriskany' ? 30 : s.id === 'titanic' ? 19 : s.id === 'blucher' ? 22 : 3),
    ),
  })),
]

function intercept(p: Location, a: Animal): Lead {
  if (a.bait) return { id: a.id, animal: a, x: a.bait.x, y: a.y, z: a.bait.z }
  const angle = Math.atan2((p.x - a.x) / a.rx, (p.z - a.z) / a.rz)
  return {
    id: a.id,
    animal: a,
    x: a.x + Math.sin(angle) * a.rx,
    y: a.y,
    z: a.z + Math.cos(angle) * a.rz,
  }
}

function compass(degrees: number) {
  return String((Math.round(degrees / 10) * 10) % 360).padStart(3, '0') + '°'
}

function closest(p: Location, found: Set<Discovery>, animals: Animal[]) {
  const progress = caveProgress(found)
  const exploring =
    progress > 0 && progress < caveIds.size && p.y < -4 && heightAt(cover, p.x, p.z) > 0.5
  let best: Lead | undefined
  let distance = Infinity
  for (const site of [...sites, ...animals.map((a) => intercept(p, a))]) {
    if (found.has(site.id)) continue
    if (exploring && !caveIds.has(site.id)) continue
    if (!progress && caveIds.has(site.id) && site.id !== 'cathedral') continue
    const a = site.animal
    if (a && inLowerCave(a.x, a.y, a.z)) continue
    const wait =
      a && Math.max(a.rx, a.rz) > 4 && a.mesh.position.distanceToSquared(p) > 12 ** 2
        ? Math.PI / a.speed
        : 0
    const score = Math.hypot(site.x - p.x, site.y - p.y, site.z - p.z) + wait
    if (score < distance) {
      best = site
      distance = score
    }
  }
  return best
}

const deepFinds: Discovery[] = ['organ', 'brine', 'fireflies']

function lowerCourse(p: Location, id?: Discovery) {
  const leaving = !id
  let path = traverse,
    segment = 0,
    nearest = Infinity
  for (const route of [traverse, bypass]) {
    for (let i = 0; i < route.length - 1; i++) {
      const [x, y, z] = route[i],
        [a, b, c] = route[i + 1]
      const u = a - x,
        v = b - y,
        w = c - z
      const t = Math.min(
        1,
        Math.max(0, ((p.x - x) * u + (p.y - y) * v + (p.z - z) * w) / (u * u + v * v + w * w)),
      )
      const d = (p.x - x - u * t) ** 2 + (p.y - y - v * t) ** 2 + (p.z - z - w * t) ** 2
      if (d < nearest) {
        nearest = d
        path = route
        segment = i
      }
    }
  }
  const southern = id === 'fireflies'
  const east = leaving || southern ? p.x > 56 : id === 'brine'
  const switchRoute = !leaving && southern !== (path === bypass)
  function junction(route: number[][]) {
    const margin = route === traverse ? 1 : 0
    return east ? route.length - 1 - margin : margin
  }
  let goal = east ? path.length - 1 : 0
  if (switchRoute) goal = junction(path)
  else if (!leaving) goal = southern ? 3 : id === 'organ' ? 4 : 8
  let next = goal > segment ? segment + 1 : segment
  const [a, b, c] = path[next]
  if (Math.hypot(p.x - a, p.y - b, p.z - c) < 1.7) {
    if (next !== goal) next += Math.sign(goal - next)
    else if (switchRoute || (leaving && path === bypass)) {
      path = path === bypass ? traverse : bypass
      const inward = east ? -1 : 1
      next = junction(path) + (leaving ? -inward : inward)
    }
  }
  const [x, y, z] = path[next]
  const text = leaving
    ? t('Head back up through the tunnels. Look for blue light overhead at the shaft.')
    : path === bypass && !southern
      ? t('Leave the glowing swarm behind and take the deeper passage at the fork.')
      : locale() === 'nb'
        ? hintsNb[id]
        : hints[id]
  return {
    x,
    y: leaving && path === traverse && (next === 0 || next === path.length - 1) ? -34 : y,
    z,
    text,
  }
}

export function createClue(found: Set<Discovery>, animals: Animal[]) {
  let lead: Lead | undefined
  function read(p: Location, heading = 0) {
    if (inLowerCave(p.x, p.y, p.z)) {
      if (!lead || found.has(lead.id) || !deepFinds.includes(lead.id)) {
        const first: Discovery = p.z > 0 ? 'fireflies' : p.x < 56 ? 'organ' : 'brine'
        const next = [first, ...deepFinds].find((id) => !found.has(id))
        lead = sites.find((site) => site.id === next)
      }
      const course = lowerCourse(p, lead?.id)
      return guide(p, heading, course, course.text)
    }
    if (!lead || found.has(lead.id)) lead = closest(p, found, animals)
    if (!lead)
      return {
        turn: undefined,
        course: t('Log complete'),
        text: t('You’ve found every site and species.'),
      }
    const { id, animal } = lead
    let target: Location = lead
    let text = locale() === 'nb' ? hintsNb[id] : hints[id]
    if (
      (id === 'fossil' && (p.y > -32 || Math.hypot(p.x - 66, p.z + 5) > 16)) ||
      id === 'angelita'
    ) {
      target = { x: 76, y: id === 'fossil' ? -35 : -27, z: -8 }
      if (p.y > -16)
        text = t('Find a hole in the limestone roof and descend through it toward the mist.')
      else if (id === 'fossil')
        text = t('Descend through the mist and look west for a low passage.')
    }
    if (id === 'fossil' && p.x < 57 && p.y < -32 && Math.abs(p.z + 5) < 6) {
      target = lead
      text = t('Follow the blue sparks east under the rock. Look for tusks on the floor beyond.')
    }
    if ((id === 'sparks' && p.y > -29) || (id === 'ochre' && p.y > -4)) {
      target = { x: 36, y: id === 'sparks' ? -35 : -10, z: -8 }
      text = t(
        'Look for a wide opening in the limestone above a school of silver fish. Descend through it.',
      )
    }
    if (animal) {
      const nearby = Math.hypot(p.x - lead.x, p.z - lead.z, p.y - lead.y) < 6
      if (animal.mesh.position.distanceToSquared(p) < 12 ** 2) {
        target = animal.mesh.position
      } else if (nearby) {
        const { x, z, rx, rz } = animal
        const angle = Math.atan2((lead.x - x) / rx, (lead.z - z) / rz) - 0.55
        const incoming = bearing(p, { x: x + rx * Math.sin(angle), z: z + rz * Math.cos(angle) })
        return {
          course: t('Face {heading} · {depth} m deep', {
            heading: compass(incoming.degrees),
            depth: Math.round(-lead.y),
          }),
          turn: incoming.degrees - heading,
          text,
        }
      } else if (animal.bait) {
        text = t('Find the ball of silver fish. {hint}', { hint: text })
      }
    }
    if (deepFinds.includes(id)) {
      const east = id === 'brine'
      target = { x: east ? 76 : 37, y: east ? -47 : -39, z: -6 }
      text = east
        ? t('Dive through the mist. Look for a dark opening between the boulders below.')
        : t('Descend beneath the silver fish. Look for a shaft in the floor among the blue sparks.')
    }
    return guide(p, heading, target, text)
  }
  function guide(p: Location, heading: number, target: Location, text: string) {
    const { degrees, metres } = bearing(p, target)
    const direction =
      metres < 2
        ? t('Close by')
        : compass(degrees) + ' · ~' + (metres < 5 ? metres : Math.round(metres / 5) * 5) + ' m'
    const depth = Math.max(2, Math.round(-target.y))
    return {
      course: t('{direction} · {depth} m deep', { direction, depth }),
      turn: metres < 2 ? undefined : degrees - heading,
      text,
    }
  }
  return {
    read,
    reset: () => {
      lead = undefined
    },
  }
}

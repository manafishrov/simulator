import { Vector3 } from 'three'
import type { Discovery } from './atlas.ts'
import type { Simulation } from './physics.ts'
import { atSurface } from './telemetry.ts'
import { floorAt, wrecks } from './terrain.ts'
import { destinationSites } from './destinationSites.ts'
import { bearing } from './track.ts'
import { routeCount, speciesIds } from './wildlife.ts'

export const expeditions = {
  aircraft: [
    'Missing aircraft',
    'Find a four-engine flying boat. Photograph it, then bring the ROV back to the surface.',
  ],
  survey: [
    'Hull survey',
    'Photograph the same shipwreck from two stations at least 8 m apart. Slow to 0.35 m/s or less for each photo.',
  ],
  interior: [
    'Interior inspection',
    'Enter through an open window or door. Stop inside to take a photo at 0.2 m/s or less, then back out through the same opening until the line clears. Move at least 1 m from the photo position.',
  ],
  wildlife: [
    'Wildlife census',
    'Take a centred photo of two different species. Stay at least 1.5 m away and slow to 0.35 m/s or less.',
  ],
} as const

export const skills = {
  trim: [
    'Station keeping',
    'Hold within 1 m of one spot for 10 seconds in a current of at least 0.1 m/s. Keep depth within 0.25 m and heading within 10°.',
  ],
  line: [
    'Level transect',
    'Drive 20 m forward with less than 3 m of sideways drift. Keep heading within 10° and depth within 0.3 m.',
  ],
  deep: ['Deep recovery', 'Reach 80 m and return to the surface in one dive.'],
  portrait: ['Quiet approach', 'Photograph a centred octopus from at least 2.5 m away at 0.2 m/s or less.'],
  passage: ['Whale passage', 'Catch a humpback in the camera frame.'],
} as const

export type Expedition = keyof typeof expeditions
type Skill = keyof typeof skills
export type Sight = { id: Discovery; distance: number; offset: number }
type Records = {
  dives: number
  metres: number
  deepest: number
  longest: number
  rarest?: Discovery
  skills: Skill[]
  completed: Expedition[]
}
const key = 'manafish.diveLog.v1'
// Local rarity follows how many routes in this world can lead to a sighting.
const routes = new Map<Discovery, number>(speciesIds.map((id) => [id, routeCount(id)]))
const ships: readonly Discovery[] = [
  'thunderhawk',
  'kystbas',
  'kraft',
  'ishpeming',
  'alpena',
  'marine',
  'titanic',
  'blucher',
  'oriskany',
]

function readRecords(storage?: Pick<Storage, 'getItem'>) {
  const result: Records = { dives: 0, metres: 0, deepest: 0, longest: 0, skills: [], completed: [] }
  try {
    const saved = JSON.parse((storage ?? localStorage).getItem(key) ?? '{}')
    for (const field of ['dives', 'metres', 'deepest', 'longest'] as const) {
      const value = saved?.[field]
      if (Number.isFinite(value) && value >= 0) result[field] = value
    }
    if (routes.has(saved?.rarest)) result.rarest = saved.rarest
    for (const id of Object.keys(skills) as Skill[]) {
      if (Array.isArray(saved?.skills) && saved.skills.includes(id)) result.skills.push(id)
    }
    for (const id of Object.keys(expeditions) as Expedition[]) {
      if (Array.isArray(saved?.completed) && saved.completed.includes(id)) result.completed.push(id)
    }
  } catch {
    /* A dive still works with session-only records. */
  }
  return result
}

function station(sim: Simulation) {
  return { position: sim.position.clone(), heading: sim.heading, depth: sim.depth, start: sim.time }
}

function errorFrom(start: ReturnType<typeof station>, sim: Simulation) {
  return Math.abs(((sim.heading - start.heading + 540) % 360) - 180)
}

function displacement(start: ReturnType<typeof station>, sim: Simulation) {
  const h = (start.heading * Math.PI) / 180
  const east = sim.position.x - start.position.x
  const south = sim.position.z - start.position.z
  return {
    forward: east * Math.sin(h) - south * Math.cos(h),
    cross: east * Math.cos(h) + south * Math.sin(h),
  }
}

const separation = (a: Pick<Vector3, 'x' | 'z'>, b: Pick<Vector3, 'x' | 'z'>) =>
  Math.hypot(a.x - b.x, a.z - b.z)

// All coordinates in this module live only for the current outing. Only the
// accumulated counters and the IDs of completed exercises go to storage.
export function createTraining(
  notify: (message: string) => void,
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
) {
  const records = readRecords(storage)
  const previous = new Vector3()
  let active: Expedition | undefined
  let first: { id: Discovery; position: Vector3 } | undefined
  let hold: ReturnType<typeof station> | undefined
  let transect: ReturnType<typeof station> | undefined
  let lastSave = 0
  let reachedDepth = false
  let inDive = false
  let persistent = true

  function save() {
    if (!inDive) return
    try {
      ;(storage ?? localStorage).setItem(key, JSON.stringify(records))
      persistent = true
    } catch {
      persistent = false
    }
  }

  function begin(sim: Simulation) {
    previous.copy(sim.position)
    transect = hold = first = undefined
    reachedDepth = false
    inDive = true
    records.dives++
    lastSave = 0
    if (active) notify(expeditions[active][0] + ' · ' + instruction(sim))
    save()
  }
  function end() {
    save()
    inDive = false
    first = undefined
  }
  function select(id?: Expedition) {
    active = id
    first = undefined
  }
  function earned(skill: Skill) {
    if (records.skills.includes(skill)) return
    records.skills.push(skill)
    notify('Pilot achievement · ' + skills[skill][0])
    save()
  }
  function finish(id: Expedition) {
    if (!records.completed.includes(id)) records.completed.push(id)
    notify('Expedition complete · ' + expeditions[id][0])
    select()
    save()
  }

  function practice(sim: Simulation) {
    // Use a fixed station and heading, so slow drift cannot accumulate
    // across a succession of individually small steps.
    if (sim.depth < 3 || sim.position.y - floorAt(sim.position.x, sim.position.z) < 0.5) {
      hold = transect = undefined
      return
    }
    if (!records.skills.includes('line')) {
      if (!transect || Math.abs(sim.depth - transect.depth) > 0.3 || errorFrom(transect, sim) > 10)
        transect = station(sim)
      const { forward, cross } = displacement(transect, sim)
      if (Math.abs(cross) >= 3 || forward < -0.5) transect = station(sim)
      else if (forward >= 20) earned('line')
    }
    if (!records.skills.includes('trim')) {
      if (sim.current.length() < 0.1) hold = undefined
      else if (
        !hold ||
        Math.abs(sim.depth - hold.depth) > 0.25 ||
        errorFrom(hold, sim) > 10 ||
        separation(sim.position, hold.position) > 1
      )
        hold = station(sim)
      else if (sim.time - hold.start >= 10) earned('trim')
    }
  }

  function progress(skill: Skill, sim: Simulation) {
    if (!inDive || records.skills.includes(skill)) return ''
    if (skill === 'trim' && hold)
      return (
        'Holding for ' +
        (sim.time - hold.start).toFixed(1) +
        ' s · Drift ' +
        separation(sim.position, hold.position).toFixed(2) +
        ' m'
      )
    if (skill === 'line' && transect) {
      const { forward, cross } = displacement(transect, sim)
      return (
        'Forward ' +
        Math.max(0, forward).toFixed(1) +
        ' m · Sideways drift ' +
        Math.abs(cross).toFixed(2) +
        ' m'
      )
    }
    return ''
  }

  function photograph(sim: Simulation, sights: Sight[], inside?: Discovery) {
    const speed = sim.velocity.length()
    if (speed <= 0.2 && sights.some((s) => s.id === 'octopus' && s.distance >= 2.5 && s.offset <= 0.6))
      earned('portrait')
    if (!active) return
    if (active === 'interior') {
      if (first) return
      if (!inside) return notify('Enter a cabin before taking your inspection photo.')
      if (speed > 0.2) return notify('Slow to 0.2 m/s and take another photo.')
      first = { id: inside, position: sim.position.clone() }
      return notify('Inspection photo logged · Back out through the same opening to clear the line.')
    }
    if (active === 'aircraft') {
      if (first) return
      if (!sights.some((s) => s.id === 'sunderland'))
        return notify('Frame the aircraft within 9.5 m and take another photo.')
      first = { id: 'sunderland', position: sim.position.clone() }
      return notify('Aircraft confirmed · Return to the surface.')
    }
    if (speed > 0.35) return notify('Slow to 0.35 m/s and take another photo.')
    if (active === 'wildlife') {
      const candidate = sights.find(
        (s) => routes.has(s.id) && s.distance >= 1.5 && s.offset <= 0.6 && s.id !== first?.id,
      )
      if (!candidate)
        return notify(
          first
            ? 'Centre a different species from at least 1.5 m away.'
            : 'Centre an animal from at least 1.5 m away.',
        )
      if (first) return finish(active)
      first = { id: candidate.id, position: sim.position.clone() }
      return notify('First portrait logged · Photograph a different species.')
    }
    const ship = sights.find((s) => ships.includes(s.id) && (!first || s.id === first.id))
    if (!ship)
      return notify(first ? 'Frame the same wreck for the second photo.' : 'Frame a shipwreck within 9.5 m.')
    if (!first) {
      first = { id: ship.id, position: sim.position.clone() }
      return notify('First station logged · Move 8 m along the hull.')
    }
    if (separation(sim.position, first.position) < 8)
      return notify('Move at least 8 m from the first station along the hull.')
    finish(active)
  }

  function sample(sim: Simulation, sights: Sight[], manual: boolean, inside?: Discovery) {
    if (!inDive) return
    records.metres += previous.distanceTo(sim.position)
    previous.copy(sim.position)
    records.deepest = Math.max(records.deepest, sim.depth)
    records.longest = Math.max(records.longest, sim.time)
    if (!records.skills.includes('trim') || !records.skills.includes('line')) practice(sim)
    if (sim.depth >= 80) reachedDepth = true
    if (reachedDepth && !records.skills.includes('deep') && atSurface(sim)) earned('deep')
    for (const { id } of sights) {
      const count = routes.get(id)
      if (count && (!records.rarest || count < routes.get(records.rarest)!)) records.rarest = id
      if (id === 'humpback') earned('passage')
    }
    if (manual) photograph(sim, sights, inside)
    if (first && active === 'aircraft' && atSurface(sim)) finish(active)
    if (
      first &&
      active === 'interior' &&
      !inside &&
      !sim.routedLine &&
      first.position.distanceTo(sim.position) >= 1
    )
      finish(active)
    if (sim.time - lastSave >= 15) {
      lastSave = sim.time
      save()
    }
  }

  // Give a coarse fix in the paused briefing. No undiscovered site is
  // added to the chart and the course is recalculated from current position.
  function instruction(sim: Simulation) {
    if (!active) return ''
    if (!inDive) return 'Launch to start. Pause to check your progress.'
    if (first) {
      if (active === 'aircraft') return 'Aircraft photographed. Rise to the surface.'
      if (active === 'interior' && sim.routedLine)
        return 'Photo logged. Retrace your path to clear the tether.'
      if (active === 'interior') return 'Photo logged. Move at least 1 m from the photo position and exit.'
      if (active === 'wildlife') return 'One species logged. Photograph another.'
      return (
        'First station logged. Separation ' +
        separation(sim.position, first.position).toFixed(1) +
        ' m of 8 m.'
      )
    }
    if (active === 'wildlife')
      return 'Watch for animals near the silver shoals. Hold still and let them approach.'
    const sites =
      active === 'interior'
        ? [
            ...wrecks.filter((s) => ['kystbas', 'kraft', 'oriskany', 'blucher', 'titanic'].includes(s.id)),
            ...destinationSites.filter((s) => s.id === 'rorbu').map((s) => ({ ...s, y: s.bed })),
          ]
        : wrecks.filter((s) => (active === 'aircraft' ? s.id === 'sunderland' : ships.includes(s.id)))
    const nearest = sites.sort((a, b) => separation(sim.position, a) - separation(sim.position, b))[0]
    if (!nearest) return ''
    const { degrees, metres } = bearing(sim.position, nearest)
    const course = String((Math.round(degrees / 5) * 5) % 360).padStart(3, '0')
    const range = metres < 8 ? 'On site' : course + '° · ~' + Math.round(metres / 10) * 10 + ' m'
    return range + ' · Seabed near ' + Math.round(-nearest.y) + ' m'
  }

  return {
    records,
    begin,
    end,
    save,
    sample,
    select,
    instruction,
    progress,
    get active() {
      return active
    },
    get persistent() {
      return persistent
    },
  }
}

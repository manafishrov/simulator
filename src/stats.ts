import { Vector3 } from 'three'
import type { Simulation } from './physics.ts'

const key = 'manafish.diveLog.v1'
type Store = Pick<Storage, 'getItem' | 'setItem'>
type DiveSample = Pick<Simulation, 'position' | 'time' | 'depth'>

// Keep the counters from older dive logs. A route and its launch point
// only exist during the current dive.
export function createStats(storage?: Store) {
  const totals = { dives: 0, metres: 0, deepest: 0, longest: 0 }
  const dive = { metres: 0, deepest: 0, seconds: 0 }
  const previous = new Vector3()
  let active = false
  let persistent = true
  let lastSave = 0
  try {
    const saved = JSON.parse((storage ?? localStorage).getItem(key) ?? '{}')
    for (const field of ['dives', 'metres', 'deepest', 'longest'] as const) {
      const value = saved?.[field]
      if (Number.isFinite(value) && value >= 0) totals[field] = value
    }
  } catch {
    persistent = false
  }

  function save() {
    if (!active) return
    try {
      ;(storage ?? localStorage).setItem(key, JSON.stringify(totals))
      persistent = true
    } catch {
      persistent = false
    }
  }

  function begin(sim: DiveSample) {
    previous.copy(sim.position)
    dive.metres = dive.seconds = lastSave = 0
    dive.deepest = sim.depth
    totals.deepest = Math.max(totals.deepest, dive.deepest)
    totals.dives++
    active = true
    save()
  }

  function sample(sim: DiveSample) {
    if (!active) return
    const step = previous.distanceTo(sim.position)
    previous.copy(sim.position)
    dive.metres += step
    dive.seconds = sim.time
    dive.deepest = Math.max(dive.deepest, sim.depth)
    totals.metres += step
    totals.longest = Math.max(totals.longest, dive.seconds)
    totals.deepest = Math.max(totals.deepest, dive.deepest)
    if (sim.time - lastSave >= 15) {
      lastSave = sim.time
      save()
    }
  }

  return {
    totals,
    dive,
    begin,
    sample,
    save,
    end() {
      save()
      active = false
    },
    get active() {
      return active
    },
    get persistent() {
      return persistent
    },
  }
}

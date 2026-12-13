import assert from 'node:assert/strict'
import { test } from 'node:test'
import { scoreMix } from '../src/music.ts'
import { wrecks } from '../src/terrain.ts'

test('the score follows the local habitat and ignores sites far below the ROV', () => {
  const vessel = wrecks.find((s) => s.id === 'titanic')!
  assert.equal(scoreMix({ ...vessel, y: -5 }).wreck, 0)
  assert.equal(scoreMix({ ...vessel, y: vessel.y + 6 }).wreck, 1)
  assert.equal(scoreMix({ x: 32, y: -8, z: -5 }).cave, 1)
  assert.equal(scoreMix({ x: 36, y: -15, z: -8 }).cave, 1)
  assert.equal(scoreMix({ x: -7, y: -63, z: -180 }).deep, 1)
  assert.equal(scoreMix({ x: -7, y: -6, z: -180 }).open, 1)
  assert(scoreMix({ x: -38, y: -5, z: 148 }).shelf > 0.9)
  let previous = 0
  for (let depth = 0; depth <= 94; depth += 0.2) {
    const mix = scoreMix({ ...vessel, y: -depth })
    const weights = Object.values(mix)
    assert(weights.every((n) => n >= 0 && n <= 1))
    assert(Math.abs(weights.reduce((a, b) => a + b) - 1) < 1e-6)
    assert(Math.abs(mix.wreck - previous) < 0.025)
    previous = mix.wreck
  }
})

test('the wreck score follows the slope from the raised stern to the deeper bow of Blücher', () => {
  const site = wrecks.find((s) => s.id === 'blucher')!
  const stern = { x: site.x - 93 * Math.sin(site.yaw), z: site.z - 93 * Math.cos(site.yaw) }
  const bow = { x: site.x + 93 * Math.sin(site.yaw), z: site.z + 93 * Math.cos(site.yaw) }
  assert.equal(scoreMix({ ...stern, y: -60 }).wreck, 1)
  assert(scoreMix({ ...bow, y: -60 }).wreck < .6)
  assert.equal(scoreMix({ ...bow, y: -50 }).wreck, 0)
  assert.equal(scoreMix({ ...bow, y: -84 }).wreck, 1)
})

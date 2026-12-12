import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DoubleSide, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three'
import { collideHeadland } from '../src/contacts.ts'
import { createLog } from '../src/discoveries.ts'
import { Simulation } from '../src/physics.ts'
import { ceiling, crown, floorAt, heightAt, shelter, skylights, wrecks } from '../src/terrain.ts'
import { createWrecks } from '../src/wrecks.ts'

function dive() {
  const sim = new Simulation()
  const models = createWrecks(new Scene(), new MeshBasicMaterial({ side: DoubleSide }), sim.wrecks)
  sim.stabilized = sim.depthHold = true
  return { sim, models }
}

test('the launch channel is open water and the eastern cave has a roof and open shafts', () => {
  assert.equal(shelter(0,-6,-10),0)
  assert.equal(heightAt(ceiling,0,-10),-Infinity)
  assert(shelter(32,-8,-5) > .9)
  assert(floorAt(64,-24) < -20)
  const roof = heightAt(ceiling,32,-5)
  const p = new Vector3(32,roof,-5), velocity = new Vector3(0,1,0)
  collideHeadland(p,.16,velocity)
  assert(p.y < roof && velocity.y < 1)
  for (const [x,z] of skylights) assert.equal(heightAt(ceiling,x,z),heightAt(crown,x,z))
})

test('the camera logs each wreck only once when close and pointing at its surface', () => {
  const { models } = dive()
  const camera = new PerspectiveCamera(71,4/3)
  const names: string[] = []
  const observe = createLog(models, (name,count) => assert.equal(names.push(name),count))
  for (const [i,site] of wrecks.entries()) {
    const target = new Vector3(site.x,site.y,site.z)
    camera.position.copy(target)
    camera.position.y += 16
    camera.lookAt(target)
    observe(camera)
    camera.position.y -= 9
    camera.rotateY(Math.PI)
    observe(camera)
    assert.equal(names.length,i)
    camera.lookAt(target)
    observe(camera)
    observe(camera)
    assert.equal(names.length,i+1)
  }
  assert.deepEqual(names,wrecks.map(s => s.name))
})

test('a descent onto each wreck stops at the same surface seen by the camera', () => {
  const { sim } = dive()
  for (const site of wrecks) {
    const p = new Vector3(site.x,site.y+10,site.z)
    const velocity = new Vector3(0,-1,0)
    for (let i=0; i<500 && velocity.y < -.95; i++) {
      p.y -= .02
      sim.wrecks.collide(p,.16,velocity)
    }
    assert(p.y > site.y+2,site.name)
    assert(velocity.y > -.95)
  }
})

// Steer through both loops with the stock controller and the full tether.
// Both routes bend around a spur before converging in the eastern gallery.
for (const [name, fork] of Object.entries({
  north: [[55,-10,-23],[67,-12,-24]],
  south: [[53,-10,16],[63,-10,18]],
})) {
  test('the ' + name + ' passage reaches the far chamber without a reel stop', () => {
    const { sim } = dive()
    const route = [[5,-7,-4.8],[20,-7,-5],[39,-9,-5],...fork,[81,-9,-5],[104,-10,-9]]
    const limit = (v: number) => Math.max(-1, Math.min(1, v))
    const p = sim.position, v = sim.velocity
    for (const [x,y,z] of route) {
      const distance = () => Math.hypot(x-p.x,y-p.y,z-p.z)
      for (let i=0; i<48*120 && distance() > .36; i++) {
        sim.step(1/120, [
          limit((p.z-z)*1.5 + v.z*.9),
          limit((x-p.x)*1.4 - v.x*.83),
          limit((-y-sim.desiredDepth)*3),
        ])
        assert(sim.tension < 20)
      }
      assert(distance() <= .36, 'blocked near ' + p.toArray())
    }
  })
}

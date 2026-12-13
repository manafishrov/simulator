import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DoubleSide, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three'
import { collideHeadland } from '../src/contacts.ts'
import { moorings, references } from '../src/atlas.ts'
import { createLog, loadFinds, targets, total } from '../src/discoveries.ts'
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
  assert.deepEqual(names,wrecks.map(s => s.id))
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
    const tall = ['kystbas','kraft','sunderland','ishpeming','alpena','marine','vents'].includes(site.id)
    assert(p.y > site.y + (tall ? 2 : .4),site.name)
    assert(velocity.y > -.95)
  }
})

// Steer through the inner forks and both outer loops with the stock controller and full tether.
for (const [name, fork] of Object.entries({
  north: [[55,-10,-23],[67,-12,-24],[81,-9,-5]],
  south: [[53,-10,16],[63,-10,18],[81,-9,-5]],
  limestone: [[55,-10,-23],[64,-12,-26],[80,-12,-36],[86,-12,-35],[94,-12,-34]],
  whale: [[53,-10,16],[63,-10,18],[70,-10,14],[84,-10,15],[89,-10,15]],
})) {
  test('the ' + name + ' passage reaches the far chamber without a reel stop', () => {
    const { sim } = dive()
    const route = [[5,-7,-4.8],[20,-7,-5],[39,-9,-5],...fork,[104,-10,-9]]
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

test('every launch moves the hull and its own anchor, and a fresh dive starts in the channel', () => {
  const sim = new Simulation(), second = new Simulation()
  for (const origin of moorings) {
    const { x, z } = origin
    sim.reset(120,x,z)
    assert.deepEqual(sim.position.toArray(),[x,-6,z])
    assert(floorAt(x,z)<-6.5)
    sim.step(1/120,[])
    second.step(1/120,[])
    assert.deepEqual(sim.tether.at(-1)!.toArray(),[x-5,0,z+8])
    assert.deepEqual(second.tether.at(-1)!.toArray(),[-5,0,8])
  }
  sim.reset()
  assert.deepEqual(sim.position.toArray(),[0,-6,0])
})

test('the log stores only unique discovery IDs and restores valid entries after reload', () => {
  const { models } = dive()
  const camera = new PerspectiveCamera(71,4/3)
  let saved = '["unknown","kraft","kraft"]'
  const storage = {
    getItem: () => saved,
    setItem: (_key:string,value:string) => { saved=value },
  }
  const found = loadFinds(storage)
  assert.deepEqual([...found],['kraft'])
  const observe = createLog(models,()=>{},found,storage)
  for (const site of targets.slice(wrecks.length)) {
    camera.position.set(site.x,0,site.z)
    observe(camera)
    assert(!found.has(site.id))
    camera.position.y=site.y
    observe(camera)
    assert(found.has(site.id),site.id)
  }
  assert.deepEqual(JSON.parse(saved),[...found])
  const again = createLog(models,()=>assert.fail('duplicate notification'),loadFinds(storage),storage)
  again(camera)
  assert.equal(total,Object.keys(references).length)
  assert.equal(new Set(targets.map(s=>s.id)).size,total)
  for (const {id} of targets) assert.equal(new URL(references[id][3]).protocol,'https:')
  assert.equal(loadFinds({ getItem:()=>'{broken' }).size,0)
  assert.equal(loadFinds({ getItem:()=>{throw Error('blocked')} }).size,0)
})

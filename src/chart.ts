import { moorings, references, type Discovery } from './atlas'
import { placeLink, targets, total } from './discoveries'
import { crown, floorAt, heightAt } from './terrain'
import type { Simulation } from './physics'

// A shaded relief chart derived from the same height field as the vehicle.
// World north is up. All marks, including the pilot fix, use local metres.
function terrainChart() {
  const chart = document.createElement('canvas')
  chart.width = 640
  chart.height = 800
  const ctx = chart.getContext('2d')!
  function elevation(x:number,z:number) {
    return Math.max(floorAt(x,z),heightAt(crown,x,z))
  }
  const pixels = ctx.createImageData(chart.width,chart.height)
  for (let j=0; j<chart.height; j++) {
    for (let i=0; i<chart.width; i++) {
      const x=i-396, z=j-400, k=(j*chart.width+i)*4
      const h=elevation(x,z), prev=elevation(x-.6,z-.6)
      const contour = Math.floor(h/4)!==Math.floor(prev/4)
      const light = Math.max(.04,1+h/53 + (h-prev)*.25)
      const line = contour ? 19 : (x%50===0 || z%50===0) ? 12 : 0
      pixels.data[k] = 5+light*13+line
      pixels.data[k+1] = 24+light*85+line
      pixels.data[k+2] = 38+light*91+line
      pixels.data[k+3] = 255
    }
  }
  ctx.putImageData(pixels,0,0)
  return chart
}

const hints: Partial<Record<Discovery,string>> = {
  uluburun:'Under the first skylight, amongst the fallen stone',
  vents:'Down in the northern trench',
  cenote:'Take the sunlit southern fork',
  whale:'Search the floor of the southern side gallery',
  limestone:'Past the chimneys, take the narrow northern arch',
  bloom:'Where the tunnels meet in the far east',
}

export function createJournal(sim: Simulation, found: Set<Discovery>) {
  const scene = document.querySelector<HTMLDialogElement>('#journal')!
  const map = scene.querySelector('canvas')!
  const ctx = map.getContext('2d')!
  let terrain: HTMLCanvasElement | undefined
  function refresh() {
    const count = found.size+' / '+total
    document.getElementById('finds')!.textContent = count
    scene.querySelector('output')!.textContent = count
  }
  refresh()
  function show(paused: boolean) {
    terrain ??= terrainChart()
    ctx.drawImage(terrain,0,0)
    ctx.font = '600 18px system-ui'
    function mark(x:number,z:number,tint:string,r:number) {
      ctx.beginPath()
      ctx.arc(396+x,400+z,r,0,Math.PI*2)
      ctx.fillStyle=tint
      ctx.fill()
      ctx.strokeStyle='#041824'
      ctx.lineWidth=2
      ctx.stroke()
    }
    for (const m of moorings) {
      mark(m.x,m.z,'#ffbe68',6)
      ctx.shadowBlur=4
      ctx.shadowColor='#001729'
      ctx.fillStyle='#fff'
      ctx.fillText(m.name,m.x+408,m.z+405)
      ctx.shadowBlur=0
    }
    const entries = targets.map(({id,x,y,z}) => {
      const distance = (m:typeof moorings[number]) => Math.hypot(x-m.x,z-m.z)
      const m = moorings.reduce((a,b)=>distance(a)<distance(b)?a:b)
      const bearing = Math.round(Math.atan2(x-m.x,m.z-z)*180/Math.PI+360)%360
      const hint = hints[id] ?? `${m.name} · ${bearing}° · ${Math.round(distance(m))} m · ${Math.round(-y)} m deep`
      if (!found.has(id)) return `<li><span>◇</span><div>${hint}</div></li>`
      mark(x,z,'#68ffd5',5)
      const [name,,description] = references[id]
      return `<li class="logged"><span>✓</span><div><b>${name}</b><p>${description}</p>${placeLink(id)}</div></li>`
    })
    if (paused) mark(sim.position.x,sim.position.z,'#fff',7)
    scene.querySelector('ul')!.innerHTML=entries.join('')
    scene.showModal()
  }
  return { refresh,show }
}

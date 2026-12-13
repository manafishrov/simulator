// Normal installs only need the verified snapshots. Updating them is explicit
// so an unrelated checkout or a half-finished firmware edit cannot change a dive.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const args = process.argv.slice(2)
const prebuilt = args[0] === '--controller'
if (prebuilt && (args.length !== 2 || !args[1].endsWith('.wasm')))
  throw Error('Pass the controller .wasm file alongside its matching .json metadata')
const updating = args[0] === '--update'
const upstream = args[0] === '--upstream'
if (!prebuilt && (args.length > 1 || (args.length && !updating && !upstream)))
  throw Error('Expected --update, --upstream or --controller <file.wasm>')
const manifest = 'manafish.lock.json'
type Pin = { revision: string; files: Record<string, string> }
const pins: Record<string, Pin> = JSON.parse(readFileSync(manifest, 'utf8'))
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const run = (cwd: string, command: string, ...args: string[]) =>
  execFileSync(command, args, { cwd, maxBuffer: 16 * 1024 * 1024 })
const pending = new Map<string, Buffer>()
function importController(file: string, revision?: string) {
  const metadata = JSON.parse(readFileSync(file.slice(0, -5) + '.json', 'utf8'))
  const bytes = readFileSync(file)
  if (!/^[0-9a-f]{40}$/.test(metadata.revision) || (revision && metadata.revision !== revision))
    throw Error('Missing or mismatched MCU commit')
  if (hash(bytes) !== metadata.sha256) throw Error('Controller digest mismatch')
  if (metadata.abi !== 1) throw Error('Unsupported controller ABI')
  const module = new WebAssembly.Module(bytes)
  const api = new WebAssembly.Instance(module, { wasi_snapshot_preview1: { random_get: () => 1 } }).exports
  if (typeof api.abi_version !== 'function' || api.abi_version() !== metadata.abi ||
      typeof api.parameter_count !== 'function' || api.parameter_count() !== 168)
    throw Error('Incompatible controller module')
  pins['mcu-firmware'] = { revision: metadata.revision, files: { 'src/controller.wasm': metadata.sha256 } }
  pending.set('src/controller.wasm', bytes)
}

const roots = ['app', 'firmware', 'mcu-firmware']
for (const name of roots) {
  const cwd = '../' + name
  if (prebuilt && name === 'mcu-firmware') {
    importController(args[1])
    continue
  }
  if (updating || upstream) {
    const revision = run(cwd, 'git', 'rev-parse', 'HEAD').toString().trim()
    if (run(cwd, 'git', 'status', '--porcelain', '--untracked-files=no').length)
      throw Error('Commit changes in ' + name + ' before syncing')
    if (updating) pins[name] = { revision, files: {} }
    else if (pins[name].revision !== revision) throw Error(name + ' revision differs from ' + manifest)
  }
  const pin = pins[name]
  if (!updating) {
    for (const [file, digest] of Object.entries(pin.files)) {
      if (hash(readFileSync(file)) !== digest) throw Error(file + ' differs from ' + manifest)
    }
    continue
  }
  function add(file: string, bytes: Buffer) {
    pending.set(file, bytes)
    pin.files[file] = hash(bytes)
  }
  if (name === 'app') {
    const source = (file: string) => run(cwd, 'git', 'show', pin.revision + ':' + file)
    for (const file of [
      'features/overlay/Measurement.tsx', 'features/overlay/currentDraw.ts', 'features/overlay/thrusterRpm.ts',
      'features/touchControls/Joystick.tsx', 'features/touchControls/SpringSlider.tsx',
      'features/touchControls/pointerDrag.ts', 'features/touchControls/index.tsx',
      'features/touchControls/touchControls.css', 'input/touch.ts', 'stores/directionVector.ts',
      'features/settings/input/TouchSettings.tsx', 'features/settings/forms/camera/constants.ts',
    ]) add('src/app/' + file, source('src/' + file))
    add('src/overlay/geometry.ts', source('src/features/cockpit/geometry.ts'))
    for (const file of ['nullspaceComputation.ts', 'nullspace/constants.ts', 'nullspace/postProcessing.ts',
      'nullspace/rref.ts', 'nullspace/sparsity.ts'])
      add('src/' + file, source('src/features/settings/forms/calibration/' + file))
    const messages = JSON.parse(source('messages/en-gb.json').toString())
    const touch = Object.keys(messages).filter(key => /^touch_(controls|settings)_/.test(key))
    add('src/app/messages.ts', Buffer.from(touch.map(key =>
      'export const ' + key + ' = () => ' + JSON.stringify(messages[key]) + '\n').join('')))
  } else if (name === 'firmware') {
    const output = run('.', 'nix', 'shell', '--inputs-from', '../mcu-firmware', 'nixpkgs#uv',
      '--command', 'uv', 'run', '--no-project', 'scripts/defaults.py')
    const defaults = JSON.parse(output.toString())
    add('src/factory.json', Buffer.from(JSON.stringify(defaults, null, 2) + '\n'))
  } else {
    execFileSync('nix', ['develop', '--command', 'make', 'controller-wasm'], { cwd, stdio: 'inherit' })
    importController(cwd + '/build/controller.wasm', pin.revision)
  }
}
if (updating || prebuilt) {
  pending.set(manifest, Buffer.from(JSON.stringify(pins, null, 2) + '\n'))
  for (const [file, bytes] of pending) {
    if (existsSync(file) && readFileSync(file).equals(bytes)) continue
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, bytes)
  }
}
console.log(updating || prebuilt ? 'Updated Manafish snapshots.' : 'Verified Manafish snapshots.')

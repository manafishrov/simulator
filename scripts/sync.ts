import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

import { packageCockpit, prepareCockpit } from './cockpit'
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
  const api = new WebAssembly.Instance(module, { wasi_snapshot_preview1: { random_get: () => 1 } })
    .exports
  if (
    typeof api.abi_version !== 'function' ||
    api.abi_version() !== metadata.abi ||
    typeof api.parameter_count !== 'function' ||
    api.parameter_count() !== 168
  )
    throw Error('Incompatible controller module')
  pins['mcu-firmware'] = {
    revision: metadata.revision,
    files: { 'src/controller.wasm': metadata.sha256 },
  }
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
    else if (pins[name].revision !== revision)
      throw Error(name + ' revision differs from ' + manifest)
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
    pins[name].files[file] = hash(bytes)
  }
  if (name === 'app') {
    const source = (file: string) => run(cwd, 'git', 'show', pin.revision + ':' + file)
    add('vendor/cockpit.tgz', packageCockpit(cwd, pin.revision))
    add('vendor/en-gb.json', source('messages/en-gb.json'))
    const model = source('public/manafish.glb')
    add('public/manafish.glb', model)
    const { measureHull } = await import('./hull')
    add('src/hull.json', Buffer.from(await measureHull(model)))
    const bindings = source('src-tauri/src/models/config.rs').toString()
    const keys = Object.fromEntries(
      Array.from(
        bindings.matchAll(/(\w+): Some\(default_keyboard_input\(KeyboardKey::(\w+)\)\)/g),
        ([, action, code]) => [
          action.replace(/_([a-z0-9])/g, (_, letter: string) => letter.toUpperCase()),
          code,
        ],
      ),
    )
    if (Object.keys(keys).length !== 24)
      throw Error('Keyboard bindings changed, review the new actions')
    add('vendor/keyboard.json', Buffer.from(JSON.stringify(keys, null, 2) + '\n'))
  } else if (name === 'firmware') {
    const output = run(
      '.',
      'nix',
      'shell',
      '--inputs-from',
      '../mcu-firmware',
      'nixpkgs#uv',
      '--command',
      'uv',
      'run',
      '--no-project',
      '--python',
      '3.13',
      '--with',
      'numpy==2.4.4,pydantic==2.12.5,numpydantic==2.0.0',
      'scripts/defaults.py',
    )
    const defaults = JSON.parse(output.toString())
    add('src/factory.json', Buffer.from(JSON.stringify(defaults, null, 2) + '\n'))
  } else {
    execFileSync('nix', ['develop', '--command', 'make', 'controller-wasm'], {
      cwd,
      stdio: 'inherit',
    })
    importController(cwd + '/build/controller.wasm', pin.revision)
    add(
      'vendor/controller.tgz',
      run(
        cwd,
        'git',
        'archive',
        '--format=tar.gz',
        pin.revision,
        'src/control/controller.c',
        'src/control/controller.h',
        'scripts/wasm',
        'Makefile',
        'flake.nix',
        'flake.lock',
        'LICENSE',
      ),
    )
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
if (pins.app.files['vendor/cockpit.tgz']) prepareCockpit()
console.log(updating || prebuilt ? 'Updated Manafish snapshots.' : 'Verified Manafish snapshots.')

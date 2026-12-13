import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, renameSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export function packageCockpit(cwd: string, revision: string) {
  // Pack a clean export, never local node_modules or an untracked file.
  const workspace = mkdtempSync(join(tmpdir(), 'manafish-pack-'))
  try {
    const source = execFileSync('git', ['archive', revision, 'src'], {
      cwd,
      maxBuffer: 16 * 1024 * 1024,
    })
    execFileSync('tar', ['-xf', '-', '-C', workspace], { input: source })
    const artifact = join(workspace, 'cockpit.tgz')
    execFileSync('bun', ['pm', 'pack', '--quiet', '--ignore-scripts', '--filename', artifact], {
      cwd: join(workspace, 'src'),
    })
    return readFileSync(artifact)
  } finally {
    rmSync(workspace, { recursive: true, force: true })
  }
}

export function prepareCockpit() {
  const file = 'vendor/cockpit.tgz'
  const messages = readFileSync('vendor/en-gb.json')
  const digest = createHash('sha256')
    .update(readFileSync(file))
    .update(messages)
    .update(readFileSync(import.meta.filename))
    .digest('hex')
  const stamp = '.cockpit/.digest'
  if (existsSync(stamp) && readFileSync(stamp, 'utf8') === digest) return
  const output = mkdtempSync('.cockpit-')
  try {
    // Bun packs every revision with identical timestamps. Use extraction
    // time so a running Vite server invalidates changed cockpit modules.
    execFileSync('tar', ['-xzmf', file, '-C', output, '--strip-components=1'])
    // The app uses Paraglide messages. Keep its named function API and
    // placeholder names, with the simulator locale chosen before rendering.
    const lines = ["import { t } from '../src/i18n'"]
    for (const [key, text] of Object.entries<string>(JSON.parse(messages.toString()))) {
      if (key === '$schema') continue
      if (!/^[a-zA-Z_]\w*$/.test(key) || typeof text !== 'string')
        throw Error('Unsupported message: ' + key)
      const args = [...new Set(Array.from(text.matchAll(/\{(\w+)\}/g), (m) => m[1]))]
      const params = args.length
        ? 'values: { ' + args.map((name) => name + ': string | number').join('; ') + ' }'
        : ''
      lines.push(
        'export const ' +
          key +
          ' = (' +
          params +
          ') => t(' +
          JSON.stringify(text) +
          (args.length ? ', values' : '') +
          ')',
      )
    }
    writeFileSync(join(output, 'messages.ts'), lines.join('\n') + '\n')
    writeFileSync(join(output, '.digest'), digest)
    if (existsSync('.cockpit')) rmSync('.cockpit', { recursive: true })
    renameSync(output, '.cockpit')
  } finally {
    rmSync(output, { recursive: true, force: true })
  }
}

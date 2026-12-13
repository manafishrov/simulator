import { resolve } from 'node:path'
import tsconfig from './tsconfig.json' with { type: 'json' }
import tailwindcss from '@tailwindcss/vite'
import icons from 'unplugin-icons/vite'
import autoImport from 'unplugin-auto-import/vite'
import solid from 'vite-plugin-solid'
import { defineConfig } from 'vitest/config'

// Resolve the app's platform services before the shared source fallback.
// Vite's TS paths plugin ignores importers outside tsconfig.include.
const alias = Object.entries(tsconfig.compilerOptions.paths)
  .filter(([name]) => name !== '@/*')
  .map(([name, [path]]) => ({
    find: new RegExp('^' + name + '$'),
    replacement: resolve(import.meta.dirname, path),
  }))
alias.push({ find: /^@(?=\/)/, replacement: resolve(import.meta.dirname, '.cockpit') })

export default defineConfig({
  plugins: [
    tailwindcss(),
    icons({ compiler: 'solid' }),
    autoImport({ imports: ['solid-js'], include: [/\/\.cockpit\/.*\.tsx?$/], dts: false }),
    solid(),
  ],
  resolve: {
    alias,
    conditions: ['browser', 'module', 'development|production'],
    dedupe: ['solid-js', 'tailwindcss', '@ark-ui/solid'],
  },
  test: {
    environment: 'node',
    server: {
      deps: {
        inline: [
          'solid-js',
          '@manafishrov/ui',
          '@ark-ui/solid',
          '@zag-js/solid',
          '@solid-primitives/keyed',
        ],
      },
    },
    include: ['tests/**/*.test.{ts,tsx}'],
    // Each worker owns an entire procedural seabed, terrain and wreck collision mesh.
    maxWorkers: 3,
    testTimeout: 60_000,
  },
})

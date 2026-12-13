import { resolve } from 'node:path'
import tsconfig from './tsconfig.json' with { type: 'json' }
import tailwindcss from '@tailwindcss/vite'
import icons from 'unplugin-icons/vite'
import autoImport from 'unplugin-auto-import/vite'
import solid from 'vite-plugin-solid'
import { defineConfig } from 'vitest/config'

const domTests = ['tests/home.test.ts', 'tests/inputs.test.ts']
const alias = Object.entries(tsconfig.compilerOptions.paths)
  .filter(([name]) => name !== '@/*')
  .map(([name, [path]]) => ({
    find: new RegExp('^' + name + '$'),
    replacement: resolve(import.meta.dirname, path),
  }))
alias.push({ find: /^@(?=\/)/, replacement: resolve(import.meta.dirname, '.cockpit') })

export default defineConfig({
  base: './',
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
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['tests/**/*.test.{ts,tsx}'],
          exclude: domTests,
        },
      },
      { extends: true, test: { name: 'dom', environment: 'happy-dom', include: domTests } },
    ],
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
    maxWorkers: 3,
    testTimeout: 60_000,
  },
})

import tailwindcss from '@tailwindcss/vite'
import autoImport from 'unplugin-auto-import/vite'
import solid from 'vite-plugin-solid'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    tailwindcss(),
    autoImport({ imports: ['solid-js'], include: [/\/src\/app\/.*\.tsx?$/], dts: false }),
    solid(),
  ],
  resolve: { tsconfigPaths: true, dedupe: ['solid-js', 'tailwindcss'] },
  test: {
    environment: 'node',
    // Each worker owns an entire procedural seabed, terrain and wreck collision mesh.
    maxWorkers: 3,
    testTimeout: 60_000,
  },
})

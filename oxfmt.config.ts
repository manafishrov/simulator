import { defineConfig } from 'oxfmt'

export default defineConfig({
  ignorePatterns: [
    'dist',
    '.cockpit',
    'public',
    'vendor',
    'bun.lock',
    '*.json',
    'src/factory.json',
    'README.md',
  ],
  singleQuote: true,
  semi: false,
})

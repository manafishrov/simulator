import { defineConfig } from 'oxlint'

export default defineConfig({
  ignorePatterns: ['dist', '.cockpit', 'public', 'vendor'],
  plugins: ['eslint', 'typescript', 'unicorn', 'oxc'],
  categories: { correctness: 'error' },
  rules: { 'typescript/no-explicit-any': 'error' },
})

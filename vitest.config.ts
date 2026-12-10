import { defineConfig } from 'vitest/config'
import { kclWasmAsset } from './scripts/kcl-wasm-asset.mjs'

export default defineConfig({
  plugins: [kclWasmAsset()],
  esbuild: {
    tsconfig: 'tsconfig.vitest.json',
  },
  test: {
    globals: true, // makes this work with jest default globals `describe, expect` etc
    exclude: ['build/**/*', 'node_modules/**/*'],
    testTimeout: 60000,
  },
})

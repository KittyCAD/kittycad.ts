import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.doUnmock('@kittycad/kcl-wasm-lib/package.json')
  vi.resetModules()
})

describe('the KCL Wasm asset filename', () => {
  it.each(['kcl_wasm_lib_bg.wasm', 'kcl_wasm_lib_123abcd_bg.wasm'])(
    'resolves %s from the installed package',
    async (filename) => {
      vi.doMock('@kittycad/kcl-wasm-lib/package.json', () => ({
        default: { files: ['kcl_wasm_lib.js', filename, 'kcl_wasm_lib.d.ts'] },
      }))

      const { wasmFilename } = await import('../src/wasm-asset.js')

      expect(wasmFilename).toBe(filename)
    }
  )
})

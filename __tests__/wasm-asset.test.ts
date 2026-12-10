import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.doUnmock('@kittycad/kcl-wasm-lib')
  vi.resetModules()
})

describe('the KCL Wasm asset filename', () => {
  it('uses the filename exported by the package', async () => {
    vi.doMock('@kittycad/kcl-wasm-lib', () => ({
      wasmFilename: 'kcl_wasm_lib_123abcd.wasm',
    }))

    const { wasmFilename } = await import('../src/wasm-asset.js')

    expect(wasmFilename).toBe('kcl_wasm_lib_123abcd.wasm')
  })

  it('uses the original filename for older packages', async () => {
    vi.doMock('@kittycad/kcl-wasm-lib', () => ({ wasmFilename: undefined }))

    const { wasmFilename } = await import('../src/wasm-asset.js')

    expect(wasmFilename).toBe('kcl_wasm_lib_bg.wasm')
  })
})

import { describe, expect, it } from 'vitest'
import { getWasmFilename } from '../scripts/kcl-wasm-asset.mjs'

describe('the KCL Wasm asset filename', () => {
  it.each([
    'kcl_wasm_lib_bg.wasm',
    'kcl_wasm_lib_123abcd_bg.wasm',
    'kcl_wasm_lib_123abcd.wasm',
  ])('resolves %s from the installed package', (filename) => {
    expect(
      getWasmFilename(['kcl_wasm_lib.js', filename, 'kcl_wasm_lib.d.ts'])
    ).toBe(filename)
  })

  it.each([
    { reason: 'no Wasm binary', files: ['kcl_wasm_lib.js'] },
    {
      reason: 'multiple Wasm binaries',
      files: ['kcl_wasm_lib_bg.wasm', 'kcl_wasm_lib_123abcd.wasm'],
    },
  ])('rejects a package with $reason', ({ files }) => {
    expect(() => getWasmFilename(files)).toThrow(
      'must list exactly one .wasm file'
    )
  })
})

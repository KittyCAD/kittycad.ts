import { createRequire } from 'node:module'
import { resolve } from 'node:path'

export function getWasmFilename(files) {
  const filenames = files.filter((file) => file.endsWith('.wasm'))
  if (filenames.length !== 1) {
    throw new Error('@kittycad/kcl-wasm-lib must list exactly one .wasm file')
  }
  return filenames[0]
}

export function kclWasmAsset() {
  const require = createRequire(import.meta.url)
  const { files } = require('@kittycad/kcl-wasm-lib/package.json')
  const filename = getWasmFilename(files)
  const source = resolve('src/wasm-asset.ts')

  return {
    name: 'kcl-wasm-asset',
    load(id) {
      if (resolve(id) === source) {
        return `export const wasmFilename = ${JSON.stringify(filename)}`
      }
    },
  }
}

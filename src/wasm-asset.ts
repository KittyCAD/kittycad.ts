import wasmPackage from '@kittycad/kcl-wasm-lib/package.json'

function getWasmFilename(): string {
  const filename = wasmPackage.files.find((file) => file.endsWith('_bg.wasm'))
  if (!filename) {
    throw new Error('@kittycad/kcl-wasm-lib does not list a Wasm binary')
  }
  return filename
}

/** The KCL Wasm binary that hosts should serve alongside this SDK. */
export const wasmFilename = getWasmFilename()

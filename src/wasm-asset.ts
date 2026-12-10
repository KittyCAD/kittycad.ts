import wasmPackage from '@kittycad/kcl-wasm-lib/package.json'

function getWasmFilename(): string {
  const filenames = wasmPackage.files.filter((file) => file.endsWith('.wasm'))
  if (filenames.length !== 1) {
    throw new Error('@kittycad/kcl-wasm-lib must list exactly one .wasm file')
  }
  return filenames[0]
}

/** The KCL Wasm binary that hosts should serve alongside this SDK. */
export const wasmFilename = getWasmFilename()

import * as kclWasm from '@kittycad/kcl-wasm-lib'

const wasmPackage: typeof kclWasm & { wasmFilename?: string } = kclWasm

/** The KCL Wasm binary that hosts should serve alongside this SDK. */
export const wasmFilename = wasmPackage.wasmFilename ?? 'kcl_wasm_lib_bg.wasm'

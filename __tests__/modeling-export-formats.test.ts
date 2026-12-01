import type {
  KclExportFormat,
  ModelingCmd,
  OutputFormat3d,
} from '@kittycad/lib'
import { expectTypeOf, test } from 'vitest'

test('Export3d accepts scene and native KCL formats', () => {
  type ExportFormat = Extract<ModelingCmd, { type: 'export3d' }>['format']
  expectTypeOf<ExportFormat>().toEqualTypeOf<OutputFormat3d | KclExportFormat>()
})

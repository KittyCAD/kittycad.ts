import type { ModelingCmdByType, Point2d, Point3d } from '@kittycad/lib'
import { expectTypeOf, test } from 'vitest'

test('looks up modeling requests by command type', () => {
  type Move = ModelingCmdByType['move_path_pen']
  expectTypeOf<Move>().toEqualTypeOf<{
    type: 'move_path_pen'
    path: string
    to: Point3d
  }>()
  expectTypeOf<ModelingCmdByType['start_path']>().toEqualTypeOf<{
    type: 'start_path'
  }>()
  expectTypeOf<
    ModelingCmdByType['camera_drag_move']['window']
  >().toEqualTypeOf<Point2d>()
  expectTypeOf<
    ModelingCmdByType['enable_sketch_mode']['entity_id']
  >().toEqualTypeOf<string>()

  expectTypeOf<{
    type: 'move_path_pen'
    path: string
  }>().not.toMatchTypeOf<Move>()
  // @ts-expect-error Only known command types can be looked up.
  expectTypeOf<ModelingCmdByType['not_a_command']>()
})

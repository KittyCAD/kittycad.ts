import { file, Client, ApiError } from '@kittycad/lib'

const client = new Client()

async function example() {
  const response = await file.create_file_conversion_options({
    files: [
      {
        name: 'thing.kcl',
        data: new Blob(['thing = 1'], { type: 'text/plain' }),
      },
    ],
    body: {
      output_format: {
        created: 'Timestamp override.',
        storage: 'ascii',
        tessellation: { mode: 'visual' },
        type: 'fbx',
      },
      src_format: {
        coords: {
          forward: { axis: 'y', direction: 'positive' },
          up: { axis: 'y', direction: 'positive' },
        },
        split_closed_faces: true,
        type: 'acis',
      },
    },
    client,
  })
  return response
}

describe('Testing file.create_file_conversion_options', () => {
  it('should be truthy or throw', async () => {
    try {
      await example()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
    }
  })
})

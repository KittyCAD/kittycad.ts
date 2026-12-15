import { projects, Client, ApiError } from '@kittycad/lib'

const client = new Client()

async function example() {
  const response = await projects.create_project_artifacts({
    files: [
      {
        name: 'thing.kcl',
        data: new Blob(['thing = 1'], { type: 'text/plain' }),
      },
    ],
    id: '00000000-0000-0000-0000-000000000000',
    version_id: '00000000-0000-0000-0000-000000000000',
    client,
  })
  return response
}

describe('Testing projects.create_project_artifacts', () => {
  it('should be truthy or throw', async () => {
    try {
      await example()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
    }
  })
})

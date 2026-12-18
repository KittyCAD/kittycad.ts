import { projects, Client, ApiError } from '@kittycad/lib'

const client = new Client()

async function example() {
  const response = await projects.get_project_version({
    id: '00000000-0000-0000-0000-000000000000',
    version_id: '00000000-0000-0000-0000-000000000000',
    include_scene: true,
    client,
  })
  return response
}

describe('Testing projects.get_project_version', () => {
  it('should be truthy or throw', async () => {
    try {
      await example()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
    }
  })
})

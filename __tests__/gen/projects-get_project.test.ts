import { projects, Client, ApiError } from '@kittycad/lib'

const client = new Client()

async function example() {
  const response = await projects.get_project({
    id: '00000000-0000-0000-0000-000000000000',
    include_scene: true,
    client,
  })
  return response
}

describe('Testing projects.get_project', () => {
  it('should be truthy or throw', async () => {
    try {
      await example()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
    }
  })
})

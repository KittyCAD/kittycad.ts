import { file, Client, ApiError } from '@kittycad/lib'
import fsp from 'fs/promises'

const client = new Client()

async function example() {
  const response = await file.create_file_dfm_feature_report({
    src_format: 'step',
    body: await fsp.readFile('./example.svg', 'base64'),
    client,
  })
  return response
}

describe('Testing file.create_file_dfm_feature_report', () => {
  it('should be truthy or throw', async () => {
    try {
      await example()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
    }
  })
})

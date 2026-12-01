import { addresses, Client, ApiError } from '@kittycad/lib'

const client = new Client()

async function example() {
  const response = await addresses.verify_user_address({
    body: {
      contact: {
        company: 'Company name, or an empty string when absent.',
        phone: 'Delivery contact phone, or an empty string when absent.',
        recipient: 'Individual or department receiving the delivery.',
      },
    },
    client,
  })
  return response
}

describe('Testing addresses.verify_user_address', () => {
  it('should be truthy or throw', async () => {
    try {
      await example()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
    }
  })
})

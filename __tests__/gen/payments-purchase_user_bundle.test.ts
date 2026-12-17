import { payments, Client, ApiError } from '@kittycad/lib'

const client = new Client()

async function example() {
  const response = await payments.purchase_user_bundle({
    body: {
      accept_prepaid_billing: true,
      authorized_amount_cents: 7,
      expected_payment_method_id: 'Exact saved card displayed at checkout.',
      quote_id: 'A UUID usually v4 or v7',
    },
    client,
  })
  return response
}

describe('Testing payments.purchase_user_bundle', () => {
  it('should be truthy or throw', async () => {
    try {
      await example()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
    }
  })
})

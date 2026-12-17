import { payments, Client, ApiError } from '@kittycad/lib'

const client = new Client()

async function example() {
  const response = await payments.authorize_user_bundle_repurchase({
    body: {
      accept_automatic_charges: true,
      approved_quote_id: 'A UUID usually v4 or v7',
      authorization_id: 'A UUID usually v4 or v7',
      expected_payment_method_id:
        'The default card approved for future charges.',
      maximum_total_cents: 7,
      period_limit_cents: 7,
      terms_version: 7,
    },
    client,
  })
  return response
}

describe('Testing payments.authorize_user_bundle_repurchase', () => {
  it('should be truthy or throw', async () => {
    try {
      await example()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
    }
  })
})

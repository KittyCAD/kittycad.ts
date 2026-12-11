import { factory, Client, ApiError } from '@kittycad/lib'

const client = new Client()

async function example() {
  const response = await factory.pay_user_factory_quote({
    job_id: '00000000-0000-0000-0000-000000000000',
    quote_id: '00000000-0000-0000-0000-000000000000',
    body: {
      authorized_amount_cents: 7,
      expected_payment_method_id:
        'Exact default card shown to the buyer. Omitted if no card is charged.',
      payment_attempt_id: 'A UUID usually v4 or v7',
      tax_calculation_id:
        'Frozen tax calculation displayed in the quote. Omitted for a fully funded order.',
      use_credits: true,
    },
    client,
  })
  return response
}

describe('Testing factory.pay_user_factory_quote', () => {
  it('should be truthy or throw', async () => {
    try {
      await example()
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
    }
  })
})

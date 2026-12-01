import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { AddressVerificationResponse, AddressContent } from '../../models.js'

interface VerifyUserAddressInput {
  client?: Client
  body: AddressContent
}

type VerifyUserAddressReturn = AddressVerificationResponse

/**
 * Check a US delivery address through EasyPost without saving it.
 *
 * Available to authenticated users for both personal and organization destinations. Returns status=verified and corrected postal fields, or status=invalid and validation errors. Keep the customer's contact information when saving the confirmed postal destination.
 *
 * Tags: addresses
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {AddressContent} body Request body payload
 * @returns {Promise<VerifyUserAddressReturn>} successful operation
 *
 * Possible return types: AddressVerificationResponse
 */
export default async function verify_user_address({
  client,
  body,
}: VerifyUserAddressInput): Promise<VerifyUserAddressReturn> {
  const path = `/user/address-verifications`
  const qs = buildQuery({})
  const url = path + qs
  // Backwards compatible for the BASE_URL env variable
  // That used to exist in only this lib, ZOO_HOST exists in the all the other
  // sdks and the CLI.
  const urlBase = client?.baseUrl || 'https://api.zoo.dev'
  const fullUrl = urlBase + url
  const kittycadToken = client ? client.token || '' : ''
  const headers: Record<string, string> = {}
  if (kittycadToken) headers.Authorization = `Bearer ${kittycadToken}`
  headers['Content-Type'] = 'application/json'
  const fetchOptions: RequestInit = {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  }
  const _fetch = client?.fetch || fetch
  const response = await _fetch(fullUrl, fetchOptions)
  await throwIfNotOk(response)
  const result = (await response.json()) as VerifyUserAddressReturn
  return result
}

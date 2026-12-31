import { Client, buildQuery } from '../../client.js'
import { throwIfNotOk } from '../../errors.js'

import { FeatureReport, FileDfmFeatureReportFormat } from '../../models.js'

interface CreateFileDfmFeatureReportInput {
  client?: Client
  src_format: FileDfmFeatureReportFormat
  body: string
}

type CreateFileDfmFeatureReportReturn = FeatureReport

/**
 * Get CAD file DFM feature report.
 *
 * Upload a STEP or Rhino 3DM file containing a single B-rep solid. The engine imports the solid and returns its manufacturing feature report as JSON. Currently, only blind and through holes are reported. Lengths are in meters and angles are in radians. The request body can be up to 25 MB.
 *
 * Tags: file
 *
 * @param params Function parameters.
 * @property {Client} [client] Optional client with auth token.
 * @property {FileDfmFeatureReportFormat} src_format The format of the uploaded CAD file. (query)
 * @property {string} body Request body payload
 * @returns {Promise<CreateFileDfmFeatureReportReturn>} successful operation
 *
 * Possible return types: FeatureReport
 */
export default async function create_file_dfm_feature_report({
  client,
  src_format,
  body,
}: CreateFileDfmFeatureReportInput): Promise<CreateFileDfmFeatureReportReturn> {
  const path = `/file/dfm-feature-report`
  const qs = buildQuery({ src_format: src_format })
  const url = path + qs
  // Backwards compatible for the BASE_URL env variable
  // That used to exist in only this lib, ZOO_HOST exists in the all the other
  // sdks and the CLI.
  const urlBase = client?.baseUrl || 'https://api.zoo.dev'
  const fullUrl = urlBase + url
  const kittycadToken = client ? client.token || '' : ''
  const headers: Record<string, string> = {}
  if (kittycadToken) headers.Authorization = `Bearer ${kittycadToken}`
  headers['Content-Type'] = 'application/octet-stream'
  const fetchOptions: RequestInit = {
    method: 'POST',
    headers,
    body,
  }
  const _fetch = client?.fetch || fetch
  const response = await _fetch(fullUrl, fetchOptions)
  await throwIfNotOk(response)
  const result = (await response.json()) as CreateFileDfmFeatureReportReturn
  return result
}

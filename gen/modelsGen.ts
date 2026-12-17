import fsp from 'fs/promises'
import type { OpenAPIV3 } from 'openapi-types'
import apiGen, { getSseEventReference } from './apiGen.js'

main().catch((e) => {
  // Provide a stack trace for easier debugging in CI and locally.
  console.error(
    'modelsGen error:',
    e instanceof Error ? e.stack : JSON.stringify(e, null, 2)
  )
  process.exit(1)
})

async function main() {
  // Debug checkpoints to locate failures
  console.log('[modelsGen] reading spec.json')
  const spec: OpenAPIV3.Document = JSON.parse(
    await fsp.readFile('./spec.json', 'utf8')
  )
  console.log('[modelsGen] loaded spec, generating models')
  const schemas = spec.components.schemas as {
    [key: string]: OpenAPIV3.SchemaObject
  }
  // SSE models preserve explicit nulls without changing existing REST types.
  const eventSchemas = new Set<object>()
  const visitEventSchema = (node: unknown) => {
    if (!node || typeof node !== 'object' || eventSchemas.has(node)) return
    eventSchemas.add(node)
    if (
      '$ref' in node &&
      typeof node.$ref === 'string' &&
      node.$ref.startsWith('#/components/schemas/')
    ) {
      visitEventSchema(schemas[node.$ref.split('/').pop()])
    }
    Object.values(node).forEach(visitEventSchema)
  }
  for (const path of Object.values(spec.paths)) {
    for (const operation of Object.values(path)) {
      if (
        operation &&
        typeof operation === 'object' &&
        'responses' in operation
      ) {
        const ref = getSseEventReference(operation, spec.components)
        if (ref) visitEventSchema(schemas[ref.split('/').pop()])
      }
    }
  }
  // These fields must distinguish an omitted description from an explicit null.
  const libraryDescriptionSchemas = new Set([
    schemas.CreateProjectLibraryRequest,
    schemas.ProjectLibraryResponse,
    schemas.RenameProjectLibraryRequest,
  ])
  const typeReference: { [key: string]: string } = {}
  const typeNameReference: { [key: string]: string } = {}
  let template = ''

  const addTypeName = ($ref: string, name: string) => {
    typeNameReference[$ref] = name
  }

  const makeTypeStringForNode = (
    schema: OpenAPIV3.SchemaObject,
    name = '',
    isRoot = false,
    forceOptional = false
  ): string => {
    const optional =
      forceOptional || (!!schema.nullable && !eventSchemas.has(schema))
    const namePart = name ? `${name}${optional ? '?' : ''}:` : ''
    if (schema.type === 'number' && schema.format === 'double' && isRoot) {
      return `${namePart} number /* use-type */`
    }
    if (schema.type === 'string' && schema.enum) {
      return [
        addCommentInfo(
          schema,
          `${namePart} ${schema.enum.map((e) => `'${e}'`).join(' | ')}`
        ),
        '/* use-type */',
      ].join('\n')
    }
    if (schema.type === 'string' || schema.type === 'boolean') {
      return addCommentInfo(
        schema,
        `${namePart} ${schema.type} ${
          !namePart && isRoot ? '/* use-type */' : ''
        }`
      )
    }
    if (schema.type === 'number' || schema.type === 'integer') {
      return addCommentInfo(
        schema,
        `${namePart} number ${!namePart && isRoot ? '/* use-type */' : ''}`
      )
    }
    if (schema.type === 'object' && schema.properties) {
      const requiredSet = new Set((schema as any).required || [])
      const objectInner = Object.entries(schema.properties)
        .map(([key, subSchema]: [string, OpenAPIV3.SchemaObject]) => {
          const nullType =
            eventSchemas.has(subSchema) && subSchema.nullable ? ' | null' : ''
          if (
            libraryDescriptionSchemas.has(schema) &&
            key === 'description' &&
            subSchema.type === 'string' &&
            subSchema.nullable
          ) {
            return addCommentInfo(
              subSchema,
              `${key}${requiredSet.has(key) ? '' : '?'}: string | null`
            )
          }
          if (!(subSchema.type === 'array') && !(subSchema.type === 'object')) {
            if (subSchema.allOf) {
              const ref = (subSchema.allOf[0] as any).$ref
              return addCommentInfo(
                subSchema,
                `${key}${requiredSet.has(key) ? '' : '?'}: ${
                  typeNameReference[ref]
                }${nullType}`
              )
            }
            if ((subSchema as any).$ref) {
              const ref = (subSchema as any).$ref
              return addCommentInfo(
                subSchema,
                `${key}${requiredSet.has(key) ? '' : '?'}: ${
                  typeNameReference[ref]
                }${nullType}`
              )
            }
            return (
              makeTypeStringForNode(
                subSchema,
                key,
                false,
                !requiredSet.has(key)
              ) + nullType
            )
          } else if (subSchema.type === 'array') {
            const items = subSchema.items
            if ((items as any).$ref) {
              const ref = (items as any).$ref
              return addCommentInfo(
                subSchema,
                `${key}${requiredSet.has(key) ? '' : '?'}: ${
                  typeNameReference[ref]
                }[]${nullType}`
              )
            }
            return `${makeTypeStringForNode(
              items as OpenAPIV3.SchemaObject,
              key,
              false,
              !requiredSet.has(key)
            )}[]${nullType}`
          } else if (
            subSchema.type === 'object' &&
            subSchema.additionalProperties
          ) {
            if (subSchema.additionalProperties === true) {
              return addCommentInfo(
                subSchema,
                `${key}${requiredSet.has(key) ? '' : '?'}: Record<string, unknown>${nullType}`
              )
            }
            if ((subSchema.additionalProperties as any).$ref) {
              const ref = (subSchema.additionalProperties as any).$ref
              return addCommentInfo(
                subSchema,
                `${key}${requiredSet.has(key) ? '' : '?'}: {[key: string] : ${
                  typeNameReference[ref]
                }}${nullType}`
              )
            }
            // Handle array index signatures
            if ((subSchema.additionalProperties as any).type === 'array') {
              return `${key}${
                requiredSet.has(key) ? '' : '?'
              }: {[key: string] : ${makeTypeStringForNode(
                subSchema.additionalProperties as any
              )}}${nullType}`
            }
            return `${key}${
              requiredSet.has(key) ? '' : '?'
            }: {[key: string] : ${makeTypeStringForNode(
              subSchema.additionalProperties as any
            )}}${nullType}`
          }
          if (subSchema.type === 'object' && (subSchema as any).properties) {
            return `${key}${
              requiredSet.has(key) ? '' : '?'
            }: ${makeTypeStringForNode(subSchema)}${nullType}`
          } else if (subSchema.type === 'object') {
            return `${key}${
              requiredSet.has(key) ? '' : '?'
            }: Record<string, unknown>${nullType}`
          }
          // Fallback for uncommon shapes
          return `${key}${requiredSet.has(key) ? '' : '?'}: unknown${nullType}`
        })
        .join('; ')
      return `{${objectInner}}`
    }

    // An empty object
    if (schema.type === 'object' && !schema.properties) {
      return `${namePart} {} /* Empty object */`
    }
    if (
      JSON.stringify(Object.keys(schema)) === '["description"]' ||
      JSON.stringify(Object.keys(schema)) === '["description","nullable"]'
    ) {
      return `${namePart} string`
    }
    if (schema.oneOf) {
      const unionParts = schema.oneOf.map(
        (subSchema: OpenAPIV3.SchemaObject) => {
          if (subSchema.type === 'string') {
            return `'${subSchema.enum?.[0]}'`
          } else if (
            !(subSchema.type === 'array') &&
            !(subSchema.type === 'object')
          ) {
            if (subSchema.allOf) {
              const ref = (subSchema.allOf[0] as any).$ref
              return typeReference[ref]
            }
            return makeTypeStringForNode(subSchema)
          } else if (subSchema.type === 'array') {
            const items = subSchema.items
            if ((items as any).$ref) {
              const ref = (items as any).$ref
              return `${typeReference[ref]}[]`
            }
          } else if (subSchema.type === 'object') {
            return makeTypeStringForNode(subSchema)
          }
          return 'unknown'
        }
      )
      return `${namePart} ${unionParts.join(' | ')} /* use-type */`
    }
    if (schema.anyOf) {
      const unionParts = schema.anyOf.map((subSchema: OpenAPIV3.SchemaObject) =>
        makeTypeStringForNode(subSchema)
      )
      return `${namePart} ${unionParts.join(' | ')} /* use-type */`
    }
    if (schema.allOf) {
      const ref = (schema.allOf[0] as any).$ref
      // A union member may reference a component generated later.
      return `${namePart} ${typeReference[ref] ?? typeNameReference[ref] ?? 'unknown'}`
    }
    if (schema.type === 'array') {
      return `${namePart} ${makeTypeStringForNode(schema.items as any)}[]`
    }
    // Object only has $ref inside
    if (
      schema &&
      schema instanceof Object &&
      Object.getPrototypeOf(schema) !== null &&
      '$ref' in schema &&
      typeof schema['$ref'] === 'string'
    ) {
      const ref = schema['$ref']
      // if `name` is empty, just pass back the looked-up type
      const typeString =
        (name ? `${name}: ` : '') +
        (ref in typeNameReference ? typeNameReference[ref] : 'unknown')
      return typeString
    }
    if (typeof schema.type === 'undefined') {
      return `${name}: unknown`
    }
    // Fallback for unsupported schema shapes
    return `${namePart} unknown`
  }

  const componentRef = (key: string): string => '#/components/schemas/' + key
  for (const key of Object.keys(schemas)) {
    addTypeName(componentRef(key), key)
  }
  // Always regenerate models from spec to keep typings accurate
  const modelsExportParts = []
  for (const [key, schema] of Object.entries(schemas)) {
    const typeName = typeNameReference[componentRef(key)]
    try {
      const typeBody = makeTypeStringForNode(schema, '', true)
      typeReference[componentRef(key)] = typeBody
      modelsExportParts.push(typeName)

      if (typeBody.includes('/* use-type */')) {
        template += `export type ${typeName} = ${typeBody.replaceAll(
          '/* use-type */',
          ''
        )}\n\n`
      } else {
        template += `export interface ${typeName} ${typeBody}\n\n`
      }
    } catch (e) {
      // Be resilient to odd schemas so apiGen can proceed.
      typeReference[componentRef(key)] = 'unknown'
      modelsExportParts.push(typeName)
      template += `export type ${typeName} = unknown\n\n`
    }
  }
  template += `export interface Models {\n${modelsExportParts
    .map((name) => `${name}: ${name}`)
    .join(';\n')}\n}\n\n`

  // openApi spec doesn't support a boolean that always false or always true
  // however union types with forced booleans are very valuable for type
  // narrowing in typescript. The following regex replace might be brittle,
  // but if it doesn't find these cases, the types will just be a litte worse.
  // Note this relies on the addCommentInfo function to add the "Always false"
  // comments from spec descriptions in the typescript, if these descriptions
  // change in the spec, this will need to be updated
  template = template.replaceAll(/boolean.+\/\* Always false \*\//g, 'false')
  template = template.replaceAll(/boolean.+\/\* Always true \*\//g, 'true')

  // Add a file type to the Models interface.
  template += `export type File =  {  readonly name: string;readonly data:Blob;  }\n\n`

  await fsp.writeFile(`./src/models.ts`, template, 'utf8')
  console.log('[modelsGen] wrote models.ts, starting apiGen')
  await apiGen(typeNameReference)
  console.log('[modelsGen] done')
}

function addCommentInfo(schema: any, typeString: string) {
  const {
    enum: _enum,
    type,
    allOf,
    items,
    properties,
    additionalProperties,
    description,
    ...newSchema
  } = schema
  if (!Object.keys(newSchema).length && !description) {
    return typeString
  } else if (!Object.keys(newSchema).length && description) {
    const desc = sanitizeForJsDoc(description)
    return `\n/** ${desc} */\n${typeString}`
  } else if (Object.keys(newSchema).length <= 2 && description?.length < 50) {
    const meta = JSON.stringify({ ...newSchema, description })
      .slice(1, -1)
      .replaceAll(',"', ', "')
      .replaceAll('"', '')
    return `\n/** ${sanitizeForJsDoc(meta)} */\n${typeString}`
  }
  return `\n/**\n${indentBlock(
    JSON.stringify({ ...newSchema, description }, null, 2)
      .split('\n')
      .map(sanitizeForJsDoc)
      .join('\n')
  )}\n*/\n${typeString}`
}

function sanitizeForJsDoc(str: string): string {
  // Avoid prematurely terminating a JSDoc block inside descriptions.
  // Replace closing token with a visually similar but safe sequence.
  return String(str).replaceAll('*/', '*\\/')
}

function indentBlock(s: string, indent = ' * '): string {
  return s
    .split('\n')
    .map((l) => `${indent}${l}`)
    .join('\n')
}

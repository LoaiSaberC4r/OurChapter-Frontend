import openapiTS, { astToString } from 'openapi-typescript';
import ts from 'typescript';

export async function generateTypes(snapshot) {
  const ast = await openapiTS(structuredClone(snapshot), {
    defaultNonNullable: false,
    transform(schema) {
      if (schema.format === 'binary') return ts.factory.createTypeReferenceNode('Blob');
    },
  });
  return astToString(ast);
}

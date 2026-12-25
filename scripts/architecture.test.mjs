import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { inspect } from './architecture.mjs';
function fixture(files, pins) {
  const root = mkdtempSync(join(tmpdir(), 'oc-boundaries-'));
  try {
    if (pins) {
      mkdirSync(join(root, 'contracts'));
      writeFileSync(join(root, 'contracts/generated.sha256.json'), JSON.stringify(pins));
    }
    writeFileSync(
      join(root, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          moduleResolution: 'bundler',
          module: 'preserve',
          paths: { '@app/*': ['./src/app/*'] },
        },
      }),
    );
    for (const [name, text] of Object.entries(files)) {
      const path = join(root, 'src/app', name + '.ts');
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    }
    return inspect(root);
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
}
test('direct generated code changes fail even without a new import', () => {
  const errors = fixture(
    { 'generated/api': 'export const edited = true' },
    { 'src/app/generated/api.ts': '0'.repeat(64) },
  );
  assert.deepEqual(errors, ['src/app/generated/api.ts: generated file edited']);
});
test('narrow public domain import resolves an alias and barrel', () => {
  assert.deepEqual(
    fixture({
      'features/view/list': "import {id} from '@app/domains/library'",
      'domains/library/index': "export {id} from './id'",
      'domains/library/id': 'export const id=1',
    }),
    [],
  );
});
for (const [name, files] of Object.entries({
  relative: { 'shared/ui': "import '../core/config'", 'core/config': '' },
  alias: { 'core/api': "import '@app/features/view/list'", 'features/view/list': '' },
  dynamic: { 'layouts/shell': "import('@app/features/view/list')", 'features/view/list': '' },
  computed: { 'core/app': 'import(name)' },
  're-export': {
    'shared/index': "export {id} from '../domains/book/id'",
    'domains/book/id': 'export const id=1',
  },
  'deep import': { 'features/a/index': "import '../b/private'", 'features/b/private': '' },
  'cross-domain': { 'domains/a/index': "import '../b'", 'domains/b/index': '' },
  cycle: { 'core/a': "import './b'", 'core/b': "export {c} from './a'" },
  'production harness': { app: "import '../dev/proof'", '../dev/proof': '' },
  'generated dependency': { 'generated/api': "import '../core/config'", 'core/config': '' },
}))
  test(name + ' is forbidden', () => assert.ok(fixture(files).length > 0));

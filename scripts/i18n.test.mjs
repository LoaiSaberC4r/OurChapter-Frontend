import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, visible } from './i18n.mjs';
test('dictionary key, parameter and Arabic plural omissions fail', () => {
  assert.deepEqual(compare({ g: 'Hello {name}' }, { g: 'مرحبًا {name}' }), []);
  assert.ok(compare({ g: 'Hello {name}' }, { g: 'مرحبًا {user}' }).length);
  assert.ok(compare({ g: 'Hello' }, {}).length);
  assert.ok(
    compare(
      { g: { one: '{count}', other: '{count}' } },
      { g: { one: '{count}', other: '{count}' } },
    ).length,
  );
});
test('templates detect nested hardcoded text, aria labels and placeholders', () => {
  assert.equal(
    visible(
      '@if (ok) { <button aria-label="Select">Save</button> } <input placeholder="Search">',
      'fixture',
    ).length,
    3,
  );
  assert.deepEqual(visible('<button>{{ title() }}</button>', 'fixture'), []);
  assert.equal(visible('<p>Welcome {{ name }}</p>', 'fixture').length, 1);
  assert.equal(
    visible(`<button [attr.aria-label]="'Delete'">{{ 'Cancel' }}</button>`, 'fixture').length,
    2,
  );
});

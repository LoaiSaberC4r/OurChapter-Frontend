import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const pkg = read('package.json');
assert.equal(process.versions.node, pkg.engines.node);
assert.equal(readFileSync('.nvmrc', 'utf8').trim(), pkg.engines.node);
assert.ok(process.env.npm_config_user_agent?.startsWith('npm/' + pkg.engines.npm + ' '));
for (const prefix of ['', 'scripts/generator/']) {
  const manifest = read(prefix + 'package.json'),
    lock = read(prefix + 'package-lock.json');
  for (const [key, version] of Object.entries({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  })) {
    assert.match(version, /^\d+\.\d+\.\d+$/, key);
    assert.equal(lock.packages['node_modules/' + key].version, version, key);
  }
}
console.log('Toolchain matches both lockfiles');

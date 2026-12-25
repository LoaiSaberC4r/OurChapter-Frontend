import ts from 'typescript';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve, relative, dirname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const unix = (p) => p.split(sep).join('/');
function sourceFiles(folder) {
  return readdirSync(folder, { recursive: true })
    .filter((f) => /\.ts$/.test(f) && !f.endsWith('.d.ts'))
    .map((f) => resolve(folder, f));
}
function violation(a, b) {
  const [area, slice] = a.split('/');
  const [target, unit] = b.split('/');
  const pure = target === 'shared' && unit === 'utils';
  const index = /^[^/]+\/[^/]+\/index\.ts$/.test(b);
  if (target === 'dev') return area !== 'dev';
  if (area === 'dev') return false;
  if (area === 'generated') return target !== 'generated';
  if (area === 'core') return !(target === 'core' || target === 'generated' || pure);
  if (area === 'shared') return target !== 'shared';
  if (area === 'layouts')
    return !['layouts', 'shared', 'core'].includes(target) && !(target === 'domains' && index);
  if (area === 'domains')
    return !(
      target === 'generated' ||
      pure ||
      (target === 'core' &&
        ['http', 'config', 'operations', 'media-transport', 'realtime'].includes(unit)) ||
      (target === 'domains' && unit === slice)
    );
  if (area === 'features')
    return !(
      ['shared', 'core', 'generated'].includes(target) ||
      (target === 'domains' && index) ||
      (target === 'features' && (unit === slice || index))
    );
  return (
    target === 'domains' ||
    target === 'generated' ||
    (target === 'features' && !/\.routes\.ts$/.test(b))
  );
}
export function inspect(root = process.cwd()) {
  const config = ts.readConfigFile(resolve(root, 'tsconfig.json'), ts.sys.readFile);
  if (config.error) throw Error('Unreadable tsconfig');
  const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
  const folder = resolve(root, 'src');
  const graph = new Map(),
    errors = [];
  const normalize = (f) => unix(relative(folder, f)).replace(/^app\//, '');
  for (const file of sourceFiles(folder)) {
    const name = normalize(file),
      source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const edges = new Set();
    graph.set(name, edges);
    function record(spec, dynamic = false) {
      if (!ts.isStringLiteralLike(spec)) {
        errors.push(name + ': unresolved dynamic module');
        return;
      }
      const id = spec.text;
      const resolved = ts.resolveModuleName(id, file, options, ts.sys).resolvedModule;
      if (!resolved) {
        if (
          id.startsWith('.') ||
          (id.startsWith('@') &&
            !id.includes('angular/') &&
            Object.keys(options.paths ?? {}).some((k) => id.startsWith(k.replace('*', ''))))
        )
          errors.push(name + ': unresolved ' + id);
        return;
      }
      if (resolved.isExternalLibraryImport) {
        if (
          name.startsWith('shared/') &&
          !/^(?:@angular\/|@lucide\/|rxjs(?:\/|$)|tslib$|vitest$)/.test(id)
        )
          errors.push(name + ': unapproved vendor ' + id);
        return;
      }
      const dest = normalize(resolved.resolvedFileName);
      if (dest.startsWith('../')) {
        errors.push(name + ': outside source ' + id);
        return;
      }
      if (violation(name, dest)) errors.push(name + ' cannot import ' + dest);
      if (
        dest.startsWith('features/') &&
        dest.endsWith('.routes.ts') &&
        !dynamic &&
        !name.startsWith('features/')
      )
        errors.push(name + ': eager route import');
      edges.add(dest);
    }
    function visit(node) {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        if (node.moduleSpecifier) record(node.moduleSpecifier);
      }
      if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument))
        record(node.argument.literal);
      if (
        ts.isImportEqualsDeclaration(node) &&
        ts.isExternalModuleReference(node.moduleReference) &&
        node.moduleReference.expression
      )
        record(node.moduleReference.expression);
      if (
        ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
      )
        record(node.arguments[0], true);
      if (ts.isExportDeclaration(node) && !node.exportClause && /^(features|domains)\//.test(name))
        errors.push(name + ': wildcard public API');
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  const visited = new Set(),
    active = new Set();
  function walk(name, chain) {
    if (active.has(name)) {
      errors.push('cycle: ' + [...chain, name].join(' -> '));
      return;
    }
    if (visited.has(name)) return;
    visited.add(name);
    active.add(name);
    for (const dep of graph.get(name) ?? []) walk(dep, [...chain, name]);
    active.delete(name);
  }
  for (const name of graph.keys()) walk(name, []);
  const manifest = resolve(root, 'contracts/generated.sha256.json');
  if (existsSync(manifest)) {
    const pins = JSON.parse(readFileSync(manifest, 'utf8'));
    for (const [file, sha] of Object.entries(pins)) {
      const absolute = resolve(root, file);
      if (
        !existsSync(absolute) ||
        createHash('sha256').update(readFileSync(absolute)).digest('hex') !== sha
      )
        errors.push(file + ': generated file edited');
    }
  }
  return errors;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = inspect();
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else console.log('Architecture checks passed');
}

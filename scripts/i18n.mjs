import { parseTemplate } from '@angular/compiler';
import ts from 'typescript';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const identifiers = /\{(\w+)\}/g;
const parameters = (text) =>
  [...new Set(Array.from(text.matchAll(identifiers), (m) => m[1]))].sort().join(',');
export function compare(en, ar) {
  const issues = [];
  for (const key of new Set([...Object.keys(en), ...Object.keys(ar)])) {
    const first = en[key],
      other = ar[key];
    if (!first || !other || typeof first !== typeof other) {
      issues.push(key + ' missing or mismatched');
      continue;
    }
    const plural = typeof first === 'object';
    const expected = parameters(plural ? (first.other ?? '') : first);
    for (const [lang, entry] of [
      ['ar', other],
      ['en', first],
    ]) {
      if (plural) {
        const categories = new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
        if (
          categories.some((form) => !entry[form]) ||
          Object.keys(entry).some((f) => !categories.includes(f))
        )
          issues.push(key + ' plural ' + lang);
      }
      for (const line of plural ? Object.values(entry) : [entry]) {
        if (
          typeof line !== 'string' ||
          !line.trim() ||
          /[{}]/.test(line.replace(identifiers, '')) ||
          parameters(line) !== expected ||
          /<\/?\w+\b/.test(line)
        )
          issues.push(key + ' invalid text or parameters ' + lang);
      }
    }
  }
  return issues;
}
export function visible(source, file) {
  const errors = [];
  const parsed = parseTemplate(source, file, { preserveWhitespaces: false });
  if (parsed.errors?.length) errors.push(file + ': invalid template ' + parsed.errors[0]);
  const visit = (node) => {
    const kind = node.constructor.name;
    if ((kind === 'Text' || kind === 'Text2') && /[\p{L}]/u.test(node.value))
      errors.push(file + ': visible ' + node.value.trim().slice(0, 48));
    if (kind.startsWith('BoundText')) {
      const expression = node.value.ast;
      for (const fragment of expression.strings ?? [])
        if (/\p{L}/u.test(fragment))
          errors.push(file + ': visible ' + fragment.trim().slice(0, 48));
      for (const part of expression.expressions ?? [])
        if (typeof part.value === 'string' && /\p{L}/u.test(part.value))
          errors.push(file + ': visible literal ' + part.value.slice(0, 48));
    }
    for (const input of node.inputs ?? []) {
      if (
        !['title', 'alt', 'aria-label', 'aria-description', 'placeholder', 'label'].includes(
          input.name,
        )
      )
        continue;
      const expression = input.value.ast;
      const fragments = expression.strings ?? [expression.value];
      for (const value of fragments)
        if (typeof value === 'string' && /\p{L}/u.test(value))
          errors.push(file + ': ' + input.name + ' ' + value);
    }
    for (const attr of node.attributes ?? []) {
      if (
        ['title', 'alt', 'aria-label', 'aria-description', 'placeholder', 'label'].includes(
          attr.name,
        ) &&
        /[\p{L}]/u.test(attr.value)
      )
        errors.push(file + ': ' + attr.name + ' ' + attr.value);
    }
    for (const child of [
      ...(node.children ?? []),
      ...(node.branches ?? []),
      ...(node.cases ?? []),
      ...(node.empty ? [node.empty] : []),
    ])
      visit(child);
  };
  parsed.nodes.forEach(visit);
  return errors;
}
export function audit() {
  const errors = [];
  const keys = new Set();
  for (const [folder, names] of [
    [
      'public/i18n',
      [
        'common',
        'errors',
        'navigation',
        'auth-shell',
        'workspace-shell',
        'reader-shell',
        'studio-shell',
        'admin-shell',
        'admin',
        'admin-catalog',
        'admin-operations',
        'auth',
        'onboarding',
        'workspace',
        'settings',
        'media',
        'categories',
        'memories',
        'books',
      ],
    ],
    ['src/dev/assets/i18n', ['ui-catalog', 'proof', 'transport']],
  ]) {
    const get = (lang) =>
      readdirSync(folder + '/' + lang)
        .filter((f) => f.endsWith('.json'))
        .map((f) => f.slice(0, -5));
    for (const name of new Set([...names, ...get('en'), ...get('ar')])) {
      const read = (lang) =>
        JSON.parse(readFileSync(folder + '/' + lang + '/' + name + '.json', 'utf8'));
      const en = read('en');
      if (!Object.keys(en).length) errors.push(name + ' empty');
      for (const k of Object.keys(en)) keys.add(name + '.' + k);
      errors.push(...compare(en, read('ar')).map((x) => name + '.' + x));
    }
  }
  for (const entry of readdirSync('src', { recursive: true })) {
    const file = 'src/' + entry.replaceAll('\\', '/');
    if (
      !/\.(?:html|ts)$/.test(file) ||
      file.includes('/generated/') ||
      file.endsWith('.spec.ts') ||
      file === 'src/index.html'
    )
      continue;
    const source = readFileSync(file, 'utf8');
    if (file.endsWith('.html')) errors.push(...visible(source, file));
    else {
      const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
      function walk(node) {
        if (
          ts.isPropertyAssignment(node) &&
          node.name.getText(ast) === 'template' &&
          ts.isStringLiteralLike(node.initializer)
        )
          errors.push(...visible(node.initializer.text, file));
        ts.forEachChild(node, walk);
      }
      walk(ast);
    }
    for (const match of source.matchAll(
      /(?:\.t\(\s*['"]([\w.-]+)['"]\s*[,)]|['"]([\w.-]+)['"]\s*\|\s*t\b)/g,
    )) {
      const key = match[1] ?? match[2];
      if (!keys.has(key)) errors.push(file + ': unknown ' + key);
    }
    if (/\$any\s*\(|bypassSecurityTrust|\[innerHTML\]|\.innerHTML\s*=/.test(source))
      errors.push(file + ': unsafe binding');
  }
  const allow = JSON.parse(readFileSync('scripts/exceptions.json', 'utf8'));
  for (const item of allow)
    if (
      !item.reason ||
      !item.file ||
      !existsSync(item.file) ||
      !item.text ||
      Date.parse(item.review) <= Date.now() ||
      !Number.isFinite(Date.parse(item.review))
    )
      throw Error('Expired or incomplete exception');
  return errors.filter((msg) => !allow.some((a) => msg === a.file + ': ' + a.text));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = audit();
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else console.log('Both locales and all templates checked');
}

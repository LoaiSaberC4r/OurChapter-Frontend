// The operation inventory defines server grants. Only client journeys and phases are assigned here.
const groups = {
  account: ['M01', '/app/settings/security', 1],
  me: ['M01 M20', 'non-UI • session capabilities', 1],
  locale: ['M22', '/', 1],
  space: ['M02 M03', '/onboarding /app/settings/space', 1],
  invitations: ['M02', '/onboarding /invite/:token', 1],
  catalog: ['M03 M04 M09', '/onboarding /app/books/:id/studio', 1],
  memories: ['M05', '/app/memories', 2],
  media: ['M06', '/app/media', 2],
  tags: ['M05 M07', '/app/memories', 2],
  search: ['M07', '/app/memories', 2],
  categories: ['M04', '/app/categories', 2, 'UX-G04'],
  books: ['M08', '/app/books', 5],
  interactions: ['M11', '/app/memories /app/memories/:id', 4],
  activity: ['M11', '/app/home', 2],
  activities: ['M11', '/app/home', 2],
  exports: ['M12 M21', '/app/exports/:id', 4, 'UX-G08'],
  qr: ['M13', '/app/books/:id/studio /qr/:id', 5, 'UX-G08'],
  journey: ['M14 M16', '/app/journey', 4],
  capsules: ['M15', '/app/capsules', 4],
  notifications: ['M17', '/app/notifications', 4],
  deleted: ['M18', '/app/recovery', 4],
  privacy: ['M19', '/app/settings/privacy', 4],
  admin: ['M20', '/admin/*', 4],
  support: ['M20', 'non-UI • member support route undecided', 4],
  imports: ['M21', '/app/imports/:id', 4],
  storage: ['M06 M21', '/app/settings/data', 4],
};

function journey(route, method) {
  if (route === '/api/v1/books/{id}' && method === 'GET')
    return ['M08 M17', '/app/books/:id /app/journey/linked-book/:id', 5];
  const [, , , group, resource, action] = route.split('/');
  if (group === 'auth') {
    return [
      'M01',
      ['logout', 'refresh'].includes(resource) ? 'non-UI • session lifecycle' : '/auth/' + resource,
      1,
    ];
  }
  if (group === 'account' && !resource) return ['M01 M22', '/app/settings/profile', 1];
  if (group === 'exports' && resource !== 'account')
    return ['M12 M21', '/app/books/:id/export /app/settings/data', 5, 'UX-G08'];
  if (group === 'books') {
    if (resource === 'generation' || (!resource && method === 'POST'))
      return ['M08 M09', '/app/books/new', 5];
    if (action === 'manifest' || action === 'bookmark' || (action === 'pages' && method === 'GET'))
      return ['M10', '/app/books/:id/read', 5];
    if (['duplicate', 'reopen', 'activities'].includes(action) || (!action && resource === '{id}'))
      return ['M08 M18', '/app/books/:id', 5];
    if (resource === 'quick')
      return ['M08', 'legacy quick endpoint, superseded by generation jobs', 5];
    if (resource === 'automatic') return ['M07 M08', '/app/memories?view=book', 4];
    if (resource === 'playback') return ['M10', '/app/books/:id/read', 5];
    if (action === 'preview') return ['M12', '/app/books/:id/export', 5, 'UX-G06'];
    if (action === 'revisions' || action === 'versions')
      return ['M18', '/app/books/:id/versions', 5];
    if (resource === '{id}')
      return ['M08 M09', '/app/books/:id/studio', 5, action === 'canvas' ? 'UX-G06 UX-G07' : ''];
  }
  if (group === 'media' && !resource) return ['M06', '/app/media', 2, 'UX-G02'];
  if (group === 'journey' && resource === '{mode}') return ['M14', '/app/journey', 4, 'UX-G05'];
  if (group === 'memories' && (!resource || ['explore', 'filters'].includes(resource)))
    return ['M05 M07', '/app/memories', 4];
  if (group === 'memories' && resource === 'bulk-operations')
    return ['M05 M18', '/app/memories /app/recovery', 4];
  if (group === 'memories' && resource === '{id}') return ['M05', '/app/memories/:id', 2];
  if (group === 'activities' && resource === 'export') return ['M21', '/app/settings/data', 4];
  if (!groups[group]) throw new Error('Unmapped route ' + route);
  return groups[group];
}

export function coverage(rows) {
  const columns = [
    'method',
    'path',
    'module',
    'auth/grant',
    'request',
    'response/status',
    'transport',
    'generated symbol',
    'UI consumer or non-UI',
    'phase',
    'status',
    'test',
    'gap',
    'operation UUID',
    'version',
    'pagination',
    'termination',
  ];
  const csv = [columns];
  for (const row of rows) {
    const [module, screen, phase, gap = ''] = journey(row.path, row.method);
    const { method, path, access, request, response, transport, name, fields, params } = row;
    const workflow = /\/media\/uploads/.test(path)
      ? 'upload'
      : /\/exports|\/books\/\{id\}\/preview/.test(path)
        ? 'publication'
        : /\/generation\/jobs|\/bulk-operations|\/imports/.test(path)
          ? 'job'
          : '';
    const integrated =
      /^\/api\/v1\/(?:journey|capsules|notifications|deleted|interactions|memories\/(?:bulk-operations|filters|explore)|books\/automatic)(?:\/|$)/.test(
        path,
      ) ||
      (method === 'GET' && (path === '/api/v1/memories' || path === '/api/v1/books/{id}'));
    csv.push([
      method,
      path,
      module,
      access,
      request,
      response,
      transport,
      'ApiOperations[' + JSON.stringify(name) + ']',
      screen,
      'WP-02 / phase ' + phase,
      phase === 5
        ? 'Phase 05 scope, see OC-MASTER-008 for per-flow evidence'
        : integrated
          ? 'wired in Phase 04, see verification ledger for evidence'
          : 'typed client ready; feature status in ledger',
      'contracts:check ' + name,
      gap,
      fields.includes('operation') ? 'operation' : '',
      [...new Set([...fields, ...params].filter((p) => /version$/i.test(p)))].join(' '),
      fields.filter((p) => /^(offset|limit|before|after)$/i.test(p)).join(' '),
      workflow,
    ]);
  }
  return (
    csv.map((row) => row.map((v) => '"' + v.replaceAll('"', '""') + '"').join(',')).join('\n') +
    '\n'
  );
}

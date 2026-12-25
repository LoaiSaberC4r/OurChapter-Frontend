const FALLBACK_TIMEZONES = [
  'UTC',
  'Africa/Cairo',
  'Africa/Casablanca',
  'Africa/Tunis',
  'Asia/Amman',
  'Asia/Baghdad',
  'Asia/Beirut',
  'Asia/Damascus',
  'Asia/Dubai',
  'Asia/Gaza',
  'Asia/Jerusalem',
  'Asia/Kuwait',
  'Asia/Muscat',
  'Asia/Qatar',
  'Asia/Riyadh',
  'Europe/Amsterdam',
  'Europe/Berlin',
  'Europe/Istanbul',
  'Europe/London',
  'Europe/Madrid',
  'Europe/Paris',
  'America/Chicago',
  'America/Los_Angeles',
  'America/New_York',
  'America/Toronto',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
] as const;

export function browserTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (resolved) {
      new Intl.DateTimeFormat('en', { timeZone: resolved });
      return resolved;
    }
  } catch {
    /* fallback to UTC */
  }
  return 'UTC';
}

export function supportedTimeZones(extra: readonly string[] = []): readonly string[] {
  const set = new Set<string>(['UTC']);
  for (const candidate of extra) {
    if (candidate && candidate.trim()) set.add(candidate.trim());
  }
  const intlWithSupport = Intl as typeof Intl & {
    supportedValuesOf?: (key: string) => string[];
  };
  try {
    const list = intlWithSupport.supportedValuesOf?.('timeZone');
    if (Array.isArray(list) && list.length > 0) {
      for (const zone of list) set.add(zone);
      return Array.from(set).sort((a, b) =>
        a === 'UTC' ? -1 : b === 'UTC' ? 1 : a.localeCompare(b),
      );
    }
  } catch {
    /* use curated fallback */
  }
  for (const zone of FALLBACK_TIMEZONES) set.add(zone);
  return Array.from(set).sort((a, b) => (a === 'UTC' ? -1 : b === 'UTC' ? 1 : a.localeCompare(b)));
}

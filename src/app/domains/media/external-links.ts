export type ExternalMediaProvider = 'youtube' | 'vimeo' | 'spotify' | 'soundcloud' | 'https';

export interface ExternalMediaLinkResult {
  readonly valid: boolean;
  readonly normalizedUrl?: string;
  readonly provider?: ExternalMediaProvider;
  readonly error?: 'external.invalid' | 'external.httpsRequired' | 'external.credentialsForbidden';
  /**
   * Mirrors backend MediaRights policy:
   * External video always requires a visible player, audio extraction is never permitted,
   * and external navigation uses explicit noopener noreferrer.
   */
  readonly policy: {
    readonly requiresVisiblePlayer: true;
    readonly audioExtractionAllowed: false;
    readonly directDownloadAllowed: false;
    readonly rel: 'noopener noreferrer';
  };
}

const DEFAULT_POLICY = {
  requiresVisiblePlayer: true,
  audioExtractionAllowed: false,
  directDownloadAllowed: false,
  rel: 'noopener noreferrer',
} as const;

function detectProvider(hostname: string): ExternalMediaProvider {
  const host = hostname.toLowerCase();
  if (host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com')) {
    return 'youtube';
  }
  if (host === 'vimeo.com' || host.endsWith('.vimeo.com')) {
    return 'vimeo';
  }
  if (host === 'open.spotify.com' || host === 'spotify.com' || host.endsWith('.spotify.com')) {
    return 'spotify';
  }
  if (host === 'soundcloud.com' || host.endsWith('.soundcloud.com')) {
    return 'soundcloud';
  }
  return 'https';
}

/**
 * Validates an external media link against OurChapter backend rules
 * (MemoryContent.Validate: absolute HTTPS URI with empty UserInfo)
 * and enforces provider restrictions without inventing standalone link storage.
 */
export function validateExternalMediaUrl(raw: string): ExternalMediaLinkResult {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) {
    return { valid: false, error: 'external.invalid', policy: DEFAULT_POLICY };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'external.invalid', policy: DEFAULT_POLICY };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'external.httpsRequired', policy: DEFAULT_POLICY };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, error: 'external.credentialsForbidden', policy: DEFAULT_POLICY };
  }
  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    return { valid: false, error: 'external.invalid', policy: DEFAULT_POLICY };
  }
  return {
    valid: true,
    normalizedUrl: parsed.href,
    provider: detectProvider(parsed.hostname),
    policy: DEFAULT_POLICY,
  };
}

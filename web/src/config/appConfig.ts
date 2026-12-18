export const APP_NAME = 'PoC2';
export const APP_SUBTITLE = 'Path of Crafting 2';
export const PRODUCTION_ORIGIN = 'https://poc2.morganan66.workers.dev';
export const DEFAULT_COMPANION_RELEASES_URL = 'https://github.com/Befardus/PoC2/releases';

export const SUPPORTED_LEAGUES = [
  'Conquerors of Wraeclast',
  'Hardcore Conquerors of Wraeclast',
  'Standard',
  'Hardcore',
] as const;

const GITHUB_RELEASES_URL_RE =
  /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/releases(\/[A-Za-z0-9_./-]*)?$/;

/**
 * Returns a strictly validated HTTPS GitHub Releases URL (defaults to Befardus/PoC2 releases,
 * or validated VITE_COMPANION_RELEASES_URL override if provided).
 */
export function getCompanionReleasesUrl(): string | null {
  const raw = (import.meta.env.VITE_COMPANION_RELEASES_URL as string | undefined)?.trim();
  if (!raw) return DEFAULT_COMPANION_RELEASES_URL;
  return GITHUB_RELEASES_URL_RE.test(raw) ? raw : null;
}

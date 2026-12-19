import { z } from 'zod';
import { SUPPORTED_LEAGUES } from '../config/appConfig';
import type { CurrencyPriceSnapshot } from '../types/poe2';
import { safeJsonParse } from '../utils/security';

export const CurrencyPriceSnapshotSchema = z.object({
  league: z.string().min(1).max(64),
  fetchedAt: z.number().finite(),
  rates: z
    .array(
      z.object({
        name: z.string().min(1).max(60),
        chaosEquivalent: z.number().finite().min(0),
        divineEquivalent: z.number().finite().min(0).optional(),
      }),
    )
    .max(150),
});

/**
 * Security Fix #3: Dedicated public price fetcher for Same-Origin /api/prices (Cloudflare Pages Function).
 * Strictly NEVER sends an Authorization header or Companion Bearer token.
 */
export async function fetchPublicCurrencyPrices(
  league: string,
  type = 'Currency',
  fetchImpl: typeof fetch = fetch,
): Promise<CurrencyPriceSnapshot> {
  const trimmedLeague = league.trim();
  const safeLeague = SUPPORTED_LEAGUES.find(
    (l) => l.toLowerCase() === trimmedLeague.toLowerCase(),
  ) ?? SUPPORTED_LEAGUES[0];

  const params = new URLSearchParams({
    league: safeLeague,
    type,
  });

  const res = await fetchImpl(`/api/prices?${params.toString()}`, {
    method: 'GET',
    credentials: 'omit',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error(`Öffentliche Kurse konnten nicht geladen werden (HTTP ${res.status}).`);
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new Error('Unerwartetes Antwortformat von /api/prices (kein JSON).');
  }

  const rawText = await res.text();
  const parsed = safeJsonParse(rawText, 256 * 1024);
  return CurrencyPriceSnapshotSchema.parse(parsed);
}

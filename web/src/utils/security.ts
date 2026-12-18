/**
 * Security utilities:
 * - Safe JSON parsing with prototype pollution key stripping
 * - Prompt-injection sanitization & strict allowlist cleaning for untrusted strings
 * - Bounded URL-safe Base64 decode (<= 128 KB)
 * - Streaming Zlib inflate with hard byte cap during decompression (<= 2 MB) against zip bombs
 */

const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function safeJsonParse(raw: string, maxBytes = 512 * 1024): unknown {
  if (typeof raw !== 'string') {
    throw new Error('JSON input must be a string.');
  }
  if (raw.length > maxBytes) {
    throw new Error(`JSON input exceeds maximum size of ${maxBytes} bytes.`);
  }
  return JSON.parse(raw, (key, value: unknown) => {
    if (FORBIDDEN_JSON_KEYS.has(key)) {
      return undefined;
    }
    return value;
  });
}

const CONTROL_CHARS_RE = /[\x00-\x1F\x7F]/g;
const BIDI_AND_ZW_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const MULTI_SPACE_RE = /\s+/g;

/**
 * Strips control chars, bidi overrides, backticks, angle brackets, and leading markdown headers
 * so untrusted game/build strings cannot break prompt delimiters or inject formatting.
 */
export function sanitizeGameString(input: string, maxLen = 100): string {
  if (typeof input !== 'string') return '';
  let cleaned = input
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(BIDI_AND_ZW_RE, '')
    .replace(/[`<>"]/g, '')
    .replace(MULTI_SPACE_RE, ' ')
    .trim();

  // Strip leading markdown heading markers (#) or blockquotes (>)
  cleaned = cleaned.replace(/^[#>]+\s*/, '').trim();

  if (cleaned.length > maxLen) {
    cleaned = cleaned.slice(0, maxLen).trim();
  }
  return cleaned;
}

const CLIPBOARD_CONTROL_CHAR_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;
const CLIPBOARD_BIDI_OVERRIDE_RE = /[\u202A-\u202E\u2066-\u2069]/;

/**
 * Security Fix #5: Strict allowlist check for browser Focus-Auto-Read & Paste.
 * Checks total character cap BEFORE .trim() to prevent main-thread freezes on huge clipboards,
 * and ensures non-PoE2 clipboard content (passwords, URLs, notes) is discarded immediately.
 */
export function isSafePoe2ClipboardText(
  rawText: unknown,
  maxTotalChars = 64 * 1024,
): rawText is string {
  if (typeof rawText !== 'string') return false;
  if (rawText.length === 0 || rawText.length > maxTotalChars) return false;

  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed.startsWith('Item Class:')) return false;
  if (!trimmed.includes('Rarity:') || !trimmed.includes('--------')) return false;
  if (CLIPBOARD_CONTROL_CHAR_RE.test(trimmed)) return false;
  if (CLIPBOARD_BIDI_OVERRIDE_RE.test(trimmed)) return false;

  const chunks = trimmed
    .split(/(?=^Item Class:)/m)
    .map((c) => c.trim())
    .filter(Boolean);
  if (chunks.length === 0 || chunks.length > 25) return false;

  for (const chunk of chunks) {
    if (chunk.length > 16 * 1024) return false;
    if (!chunk.startsWith('Item Class:') || !chunk.includes('Rarity:') || !chunk.includes('--------')) {
      return false;
    }
    const lines = chunk.split(/\r?\n/);
    if (lines.length > 120) return false;
    for (const line of lines) {
      if (line.length > 200) return false;
    }
  }
  return true;
}

export function sanitizeStringArray(items: unknown, maxItems = 25, maxLen = 100): string[] {
  if (!Array.isArray(items)) return [];
  const result: string[] = [];
  for (const entry of items) {
    if (typeof entry !== 'string') continue;
    const clean = sanitizeGameString(entry, maxLen);
    if (clean.length > 0) {
      result.push(clean);
      if (result.length >= maxItems) break;
    }
  }
  return result;
}

export function urlSafeBase64ToBytes(b64: string, maxInputChars = 128 * 1024): Uint8Array {
  const trimmed = b64.trim();
  if (trimmed.length === 0) {
    throw new Error('PoB2 code is empty.');
  }
  if (trimmed.length > maxInputChars) {
    throw new Error(`PoB2 code exceeds maximum allowed length of ${maxInputChars} characters.`);
  }

  // Convert URL-safe base64 (-, _) to standard (+, /) and add padding
  let standard = trimmed.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/=]+$/.test(standard)) {
    throw new Error('PoB2 code contains invalid Base64 characters.');
  }
  const mod = standard.length % 4;
  if (mod === 1) {
    throw new Error('Invalid Base64 padding length.');
  }
  if (mod === 2) standard += '==';
  if (mod === 3) standard += '=';

  const binary = atob(standard);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function inflateWithFormat(
  bytes: Uint8Array,
  format: 'deflate' | 'deflate-raw',
  maxOutputBytes: number,
): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream API is not available in this environment.');
  }

  const ds = new DecompressionStream(format);
  const sourceStream = new ReadableStream<Uint8Array>({
    start(controller) {
      // Feed in small chunks so decompression can abort early if a zip bomb expands mid-stream
      const chunkSize = 16 * 1024;
      for (let offset = 0; offset < bytes.byteLength; offset += chunkSize) {
        controller.enqueue(bytes.subarray(offset, Math.min(offset + chunkSize, bytes.byteLength)));
      }
      controller.close();
    },
  });

  const decompressedStream = sourceStream.pipeThrough(
    ds as unknown as ReadableWritablePair<Uint8Array, Uint8Array>,
  );
  const reader = decompressedStream.getReader();

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxOutputBytes) {
          await reader.cancel('Decompressed payload exceeded safety limit.');
          throw new Error(
            `PoB2 payload rejected: decompressed output exceeded ${maxOutputBytes} bytes (zip bomb protection).`,
          );
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }

  const result = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

/**
 * Streaming Zlib decompression with strict incremental byte counting.
 * Immediately aborts stream during inflation if output exceeds maxOutputBytes (2 MB default).
 */
export async function streamingZlibInflate(
  bytes: Uint8Array,
  maxOutputBytes = 2 * 1024 * 1024,
): Promise<Uint8Array> {
  try {
    return await inflateWithFormat(bytes, 'deflate', maxOutputBytes);
  } catch (err) {
    if (err instanceof Error && err.message.includes('zip bomb protection')) {
      throw err;
    }
    return await inflateWithFormat(bytes, 'deflate-raw', maxOutputBytes);
  }
}

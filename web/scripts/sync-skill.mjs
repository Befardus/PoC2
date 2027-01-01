import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_DIR = path.resolve(__dirname, '..');
const SKILL_NAME = 'poe2-crafting-analyst';
const SKILL_VERSION = '3.0';
const MAX_CHATGPT_INSTRUCTIONS_CHARS = 7500;
const MAX_GEMINI_ZIP_BYTES = 500 * 1024;
const SKILL_SRC_DIR = path.resolve(WEB_DIR, '..', 'skill', SKILL_NAME);
const OUT_ZIP_DIR = path.join(WEB_DIR, 'public', 'downloads');
const OUT_ZIP_FILE = path.join(OUT_ZIP_DIR, `${SKILL_NAME}.zip`);
const OUT_BUNDLE_TS = path.join(WEB_DIR, 'src', 'data', 'skillBundle.ts');

const SKILL_FILES = [
  'SKILL.md',
  'references/core-rules-1.0.md',
  'references/playbook-weapons-focus.md',
  'references/playbook-armour.md',
  'references/playbook-jewellery-belts.md',
  'references/playbook-jewels-maps.md',
];

function validateSkillMd(raw) {
  const fmMatch = raw.match(/^---\n([\s\S]*?)\n---/);
  if (!fmMatch) {
    throw new Error('SKILL.md is missing YAML frontmatter (--- ... ---)');
  }
  const fm = fmMatch[1];
  const nameMatch = fm.match(/^name:\s*(.+)$/m);
  const descMatch = fm.match(/^description:\s*(.+)$/m);
  const name = nameMatch ? nameMatch[1].trim() : '';
  const description = descMatch ? descMatch[1].trim() : '';

  if (name !== SKILL_NAME) {
    throw new Error(`SKILL.md frontmatter name "${name}" must match folder "${SKILL_NAME}"`);
  }
  if (!/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(name) || name.includes('--')) {
    throw new Error(`Invalid Agent Skills name "${name}" (only lowercase a-z, 0-9, single hyphens)`);
  }
  if (description.length === 0 || description.length > 1024) {
    throw new Error(`SKILL.md description length ${description.length} must be 1..1024 chars`);
  }
  if (/[<>]/.test(description)) {
    throw new Error('SKILL.md frontmatter description must not contain XML tags (< or >)');
  }
  if (raw.length > MAX_CHATGPT_INSTRUCTIONS_CHARS) {
    throw new Error(
      `SKILL.md length ${raw.length} exceeds ${MAX_CHATGPT_INSTRUCTIONS_CHARS}-char ChatGPT 8k safety cap`,
    );
  }
}

// Standard IEEE 802.3 CRC-32 table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Pure Node.js PKZIP archive builder (DEFLATE method 8, POSIX forward-slash names, UTF-8 flag).
 */
function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  // Deterministic DOS timestamp (2026-12-18 00:00:00)
  const dosTime = 0x0000;
  const dosDate = ((2026 - 1980) << 9) | (12 << 5) | 18;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const dataBuf = entry.data;
    const compressedBuf = zlib.deflateRawSync(dataBuf, { level: 9 });
    const crc = crc32(dataBuf);

    // Local file header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // compression method: deflate
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressedBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localParts.push(localHeader, nameBuf, compressedBuf);

    // Central directory header (46 bytes + name)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressedBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra len
    centralHeader.writeUInt16LE(0, 32); // comment len
    centralHeader.writeUInt16LE(0, 34); // disk start
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42); // local header offset

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressedBuf.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // signature
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // central dir disk
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

function main() {
  const entries = [];
  const promptSections = [];
  let coreInstructions = '';

  for (const relPath of SKILL_FILES) {
    const absPath = path.join(SKILL_SRC_DIR, relPath);
    if (!fs.existsSync(absPath)) {
      throw new Error(`Missing skill source file: ${absPath}`);
    }
    const raw = fs.readFileSync(absPath, 'utf8').replace(/\r\n/g, '\n');
    if (relPath === 'SKILL.md') {
      validateSkillMd(raw);
      coreInstructions = raw.trim();
    }
    // Wrap inside top-level `<SKILL_NAME>/` folder for Claude Skills + Gemini Skills compatibility
    entries.push({ name: `${SKILL_NAME}/${relPath}`, data: Buffer.from(raw, 'utf8') });

    const sectionTitle =
      relPath === 'SKILL.md' ? 'SKILL.md (Haupt-Instruktionen)' : relPath;
    promptSections.push(`=== ${sectionTitle} ===\n\n${raw.trim()}`);
  }

  fs.mkdirSync(OUT_ZIP_DIR, { recursive: true });
  const zipBuf = buildZip(entries);
  if (zipBuf.length > MAX_GEMINI_ZIP_BYTES) {
    throw new Error(`Generated ZIP (${zipBuf.length} bytes) exceeds 500 KB Gemini Skills cap`);
  }
  fs.writeFileSync(OUT_ZIP_FILE, zipBuf);

  const combinedPrompt = promptSections.join('\n\n---\n\n');
  const tsSource = `// AUTO-GENERATED by web/scripts/sync-skill.mjs — do not edit by hand.
export const SKILL_NAME = ${JSON.stringify(SKILL_NAME)};
export const SKILL_VERSION = ${JSON.stringify(SKILL_VERSION)};
export const SKILL_ZIP_URL = ${JSON.stringify(`/downloads/${SKILL_NAME}.zip`)};
export const SKILL_ZIP_FILENAME = ${JSON.stringify(`${SKILL_NAME}.zip`)};
export const SKILL_CORE_INSTRUCTIONS = ${JSON.stringify(coreInstructions)};
export const SKILL_SYSTEM_PROMPT = ${JSON.stringify(combinedPrompt)};
`;
  fs.writeFileSync(OUT_BUNDLE_TS, tsSource, 'utf8');

  console.log(`Generated ${OUT_ZIP_FILE} (${zipBuf.length} bytes, ${entries.length} files under ${SKILL_NAME}/)`);
  console.log(
    `Generated ${OUT_BUNDLE_TS} (core: ${coreInstructions.length} chars, full: ${combinedPrompt.length} chars)`,
  );
}

main();

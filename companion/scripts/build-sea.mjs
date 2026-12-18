import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_SEA_DIR = path.join(ROOT_DIR, 'dist-sea');

const BUNDLE_PATH = path.join(DIST_SEA_DIR, 'companion.cjs');
const SEA_CONFIG_PATH = path.join(DIST_SEA_DIR, 'sea-config.json');
const SEA_BLOB_PATH = path.join(DIST_SEA_DIR, 'sea-prep.blob');
const EXE_NAME = 'poc2-companion-win-x64.exe';
const EXE_PATH = path.join(DIST_SEA_DIR, EXE_NAME);
const SHA_PATH = path.join(DIST_SEA_DIR, 'SHA256SUMS.txt');
const SENTINEL_FUSE = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';

const VALID_SYSTEM_ROOT_RE = /^[A-Za-z]:\\Windows$/i;

function findSignTool() {
  // Security Audit #2: Prefer Administrator-protected Windows Kits path over PATH lookup
  const kitsBinDir = 'C:\\Program Files (x86)\\Windows Kits\\10\\bin';
  if (fs.existsSync(kitsBinDir)) {
    const versions = fs
      .readdirSync(kitsBinDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && /^\d+\./.test(d.name))
      .map((d) => d.name)
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));

    for (const ver of versions) {
      const candidate = path.join(kitsBinDir, ver, 'x64', 'signtool.exe');
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }

  try {
    const rawRoot = (process.env.SystemRoot ?? process.env.SYSTEMROOT ?? 'C:\\Windows').trim();
    const systemRoot = VALID_SYSTEM_ROOT_RE.test(rawRoot) ? rawRoot : 'C:\\Windows';
    const whereExe = path.win32.join(systemRoot, 'System32', 'where.exe');
    if (fs.existsSync(whereExe)) {
      const resolved = execFileSync(whereExe, ['signtool.exe'], {
        cwd: systemRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .split(/\r?\n/)
        .map((s) => s.trim())
        .find(Boolean);
      if (resolved && fs.existsSync(resolved)) {
        return resolved;
      }
    }
  } catch {
    // signtool.exe not available on PATH
  }
  return null;
}

async function main() {
  if (process.platform !== 'win32') {
    throw new Error('Windows SEA build must be executed on win32.');
  }

  fs.rmSync(DIST_SEA_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_SEA_DIR, { recursive: true });

  console.log('[1/7] Bundling companion via esbuild (CJS, native ws addons stubbed)...');
  const stubPath = path.join(ROOT_DIR, 'scripts', 'empty-stub.cjs');
  await esbuild.build({
    entryPoints: [path.join(ROOT_DIR, 'src', 'index.ts')],
    outfile: BUNDLE_PATH,
    bundle: true,
    platform: 'node',
    target: 'node24',
    format: 'cjs',
    minify: false,
    sourcemap: false,
    banner: {
      js: 'process.env.WS_NO_BUFFER_UTIL = "1"; process.env.WS_NO_UTF_8_VALIDATE = "1";',
    },
    alias: {
      bufferutil: stubPath,
      'utf-8-validate': stubPath,
    },
  });

  console.log('[2/7] Writing hardened sea-config.json...');
  const seaConfig = {
    main: BUNDLE_PATH,
    output: SEA_BLOB_PATH,
    disableExperimentalSEAWarning: true,
    useSnapshot: false,
    useCodeCache: false,
    execArgv: ['--no-addons', '--no-global-search-paths', '--disable-proto=delete'],
  };
  fs.writeFileSync(SEA_CONFIG_PATH, JSON.stringify(seaConfig, null, 2), 'utf8');

  console.log('[3/7] Generating Node SEA prep blob...');
  execFileSync(process.execPath, ['--experimental-sea-config', SEA_CONFIG_PATH], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });

  console.log('[4/7] Copying Node.js runtime binary...');
  fs.copyFileSync(process.execPath, EXE_PATH);

  console.log('[5/7] Removing upstream OpenJS Authenticode signature before postject...');
  const signTool = findSignTool();
  if (signTool) {
    execFileSync(signTool, ['remove', '/s', EXE_PATH], { stdio: 'inherit' });
  } else if (process.env.CI === 'true') {
    throw new Error(
      'signtool.exe not found in CI environment! Refusing to ship a corruptly signed SEA executable.',
    );
  } else {
    console.warn(
      '[WARNING] Windows SDK signtool.exe not found locally — skipping Authenticode removal for local dev test build. CI enforces signtool remove /s.',
    );
  }

  console.log('[6/7] Injecting SEA blob via postject...');
  const postjectCli = path.join(ROOT_DIR, 'node_modules', 'postject', 'dist', 'cli.js');
  if (!fs.existsSync(postjectCli)) {
    throw new Error(`postject CLI not found at ${postjectCli}`);
  }
  execFileSync(
    process.execPath,
    [
      postjectCli,
      EXE_PATH,
      'NODE_SEA_BLOB',
      SEA_BLOB_PATH,
      '--sentinel-fuse',
      SENTINEL_FUSE,
    ],
    { cwd: ROOT_DIR, stdio: 'inherit' },
  );

  console.log('[7/7] Running executable --smoke-test & generating SHA256SUMS.txt...');
  const smokeOut = execFileSync(EXE_PATH, ['--smoke-test'], {
    cwd: DIST_SEA_DIR,
    encoding: 'utf8',
    timeout: 10000,
  });
  if (!smokeOut.includes('SMOKE_TEST_OK')) {
    throw new Error(`Unexpected --smoke-test output: ${smokeOut}`);
  }

  const hash = crypto.createHash('sha256').update(fs.readFileSync(EXE_PATH)).digest('hex');
  fs.writeFileSync(SHA_PATH, `${hash}  ${EXE_NAME}\n`, 'utf8');

  console.log(`SEA build complete: ${EXE_PATH}`);
  console.log(`SHA-256: ${hash}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import { spawn, type ChildProcessByStdio } from 'node:child_process';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { isSafePoe2ClipboardText } from './security.js';

const VALID_SYSTEM_ROOT_RE = /^[A-Za-z]:\\Windows$/i;

/**
 * Security Fix #1 (CWE-426): Never spawn a bare 'powershell.exe' without an absolute System32 path,
 * because Windows CreateProcessW searches the directory of the running .exe (e.g. Downloads/) first.
 */
export function resolveWindowsPowerShellPath(
  env: NodeJS.ProcessEnv = process.env,
): { systemRoot: string; exePath: string } {
  const rawRoot = (env.SystemRoot ?? env.SYSTEMROOT ?? 'C:\\Windows').trim();
  const systemRoot = VALID_SYSTEM_ROOT_RE.test(rawRoot) ? rawRoot : 'C:\\Windows';
  const exePath = path.win32.join(
    systemRoot,
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe',
  );
  return { systemRoot, exePath };
}

/**
 * Single persistent PowerShell background worker using Win32 P/Invoke (user32/kernel32):
 * - Zero WinForms dependencies, zero per-tick process spawning
 * - Launched via -EncodedCommand (UTF-16LE Base64) to avoid stdin piping issues
 * - Ignore-on-Boot: records initial sequence number and never reads existing clipboard content
 * - Retry-safe: only advances $lastSeq when OpenClipboard actually succeeded (5 retries x 30ms)
 * - Fast-reject inside PowerShell: strips BOM/whitespace, checks <= 16KB and StartsWith("Item Class:")
 */
const PS_WATCHER_SCRIPT = `
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Threading;

public static class Win32Clip {
  [DllImport("user32.dll")]
  public static extern uint GetClipboardSequenceNumber();

  [DllImport("user32.dll", SetLastError = true)]
  public static extern bool OpenClipboard(IntPtr hWndNewOwner);

  [DllImport("user32.dll", SetLastError = true)]
  public static extern bool CloseClipboard();

  [DllImport("user32.dll")]
  public static extern bool IsClipboardFormatAvailable(uint format);

  [DllImport("user32.dll", SetLastError = true)]
  public static extern IntPtr GetClipboardData(uint uFormat);

  [DllImport("kernel32.dll", SetLastError = true)]
  public static extern IntPtr GlobalLock(IntPtr hMem);

  [DllImport("kernel32.dll", SetLastError = true)]
  public static extern bool GlobalUnlock(IntPtr hMem);

  public static string TryReadUnicodeText(out bool readSucceeded) {
    readSucceeded = false;
    for (int attempt = 0; attempt < 5; attempt++) {
      if (OpenClipboard(IntPtr.Zero)) {
        try {
          readSucceeded = true;
          if (!IsClipboardFormatAvailable(13)) {
            return null;
          }
          IntPtr handle = GetClipboardData(13);
          if (handle == IntPtr.Zero) {
            return null;
          }
          IntPtr ptr = GlobalLock(handle);
          if (ptr == IntPtr.Zero) {
            return null;
          }
          try {
            return Marshal.PtrToStringUni(ptr);
          } finally {
            GlobalUnlock(handle);
          }
        } finally {
          CloseClipboard();
        }
      }
      Thread.Sleep(30);
    }
    return null;
  }
}
"@

$lastSeq = [Win32Clip]::GetClipboardSequenceNumber()
[Console]::Out.WriteLine(('{"type":"ready","seq":' + $lastSeq + '}'))
[Console]::Out.Flush()

while ($true) {
  Start-Sleep -Milliseconds 250
  $seq = [Win32Clip]::GetClipboardSequenceNumber()
  if ($seq -ne $lastSeq) {
    $ok = $false
    $txt = [Win32Clip]::TryReadUnicodeText([ref]$ok)
    if ($ok) {
      $lastSeq = $seq
      if ($null -ne $txt) {
        $trimmed = $txt.TrimStart([char]0xFEFF, ' ', "\t", "\r", "\n")
        if ($trimmed.Length -le 16384 -and $trimmed.StartsWith("Item Class:")) {
          $payload = @{ type = "item"; text = $trimmed } | ConvertTo-Json -Compress
          [Console]::Out.WriteLine($payload)
          [Console]::Out.Flush()
        }
      }
    }
  }
}
`;

export class ClipboardWatcher extends EventEmitter {
  private child: ChildProcessByStdio<null, Readable, Readable> | null = null;
  private paused = false;
  private stopping = false;
  private stdoutBuffer = '';
  private lastEmittedText = '';
  private lastEmittedAt = 0;

  isPaused(): boolean {
    return this.paused;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.emit('state', { paused: this.paused });
  }

  start(): void {
    if (process.platform !== 'win32') {
      this.emit('warning', 'Clipboard auto-watcher is Windows-only; paste mode remains available.');
      return;
    }
    if (this.child) return;

    this.stopping = false;
    const { systemRoot, exePath } = resolveWindowsPowerShellPath();
    if (!fs.existsSync(exePath)) {
      this.emit(
        'warning',
        `Windows PowerShell wurde unter ${exePath} nicht gefunden (Paste-Mode bleibt aktiv).`,
      );
      return;
    }

    const encodedCommand = Buffer.from(PS_WATCHER_SCRIPT, 'utf16le').toString('base64');

    this.child = spawn(
      exePath,
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encodedCommand],
      { cwd: systemRoot, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true },
    );

    this.child.stdout.setEncoding('utf8');
    this.child.stdout.on('data', (chunk: string) => {
      this.stdoutBuffer += chunk;
      let nlIdx = this.stdoutBuffer.indexOf('\n');
      while (nlIdx !== -1) {
        const line = this.stdoutBuffer.slice(0, nlIdx).trim();
        this.stdoutBuffer = this.stdoutBuffer.slice(nlIdx + 1);
        this.handleLine(line);
        nlIdx = this.stdoutBuffer.indexOf('\n');
      }
    });

    this.child.stderr.setEncoding('utf8');
    this.child.stderr.on('data', (errChunk: string) => {
      // Never log clipboard contents; ignore benign CLIXML progress output
      const trimmed = errChunk.trim();
      if (trimmed && !trimmed.startsWith('#< CLIXML') && !trimmed.startsWith('<Objs')) {
        this.emit('warning', 'Clipboard-Watcher meldete einen PowerShell-Fehler (ohne Clipboard-Daten).');
      }
    });

    this.child.on('error', (err) => {
      this.emit('warning', `Clipboard-Watcher konnte nicht gestartet werden: ${err.message}`);
    });

    this.child.on('exit', (code) => {
      this.child = null;
      if (!this.stopping && code !== 0 && code !== null) {
        this.emit('warning', `Clipboard-Watcher unerwartet beendet (Exit-Code ${code}).`);
      }
    });
  }

  private handleLine(line: string): void {
    if (!line) return;
    try {
      const parsed = JSON.parse(line) as { type?: string; text?: unknown; seq?: number };
      if (parsed.type === 'ready') {
        this.emit('ready', parsed.seq);
        return;
      }
      if (this.paused || parsed.type !== 'item') return;
      if (!isSafePoe2ClipboardText(parsed.text)) return;

      const trimmed = parsed.text.replace(/^\uFEFF/, '').trim();
      const now = Date.now();
      // Short 800ms debounce prevents duplicate triggers from rapid OS events,
      // while still allowing re-copying an item later after clearing batch or reconnecting.
      if (trimmed === this.lastEmittedText && now - this.lastEmittedAt < 800) {
        return;
      }
      this.lastEmittedText = trimmed;
      this.lastEmittedAt = now;
      this.emit('item', trimmed);
    } catch {
      // Ignore malformed JSON frames
    }
  }

  stop(): void {
    this.stopping = true;
    if (this.child) {
      this.child.kill();
      this.child = null;
    }
  }
}

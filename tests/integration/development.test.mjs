import { expect, test, vi } from 'vitest';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runEmailCommand, startMailpit } from '../../src/development.ts';
import { createSmtpFixture } from '../support/smtp.mjs';

test('shared diagnostics check the transport without sending and submit exactly one test message', async () => {
  const fixture = await createSmtpFixture();
  const output = vi.spyOn(console, 'log').mockImplementation(() => {});
  const env = { EMAIL_MODE: 'capture', EMAIL_ENVIRONMENT: 'test', EMAIL_CAPTURE_PORT: String(fixture.port) };
  try {
    await runEmailCommand(['check'], env);
    expect(fixture.state.attempts).toBe(0);
    await runEmailCommand(['test'], env);
    expect(fixture.state.attempts).toBe(1);
    expect(fixture.state.bodies[0]).toContain('Email diagnostic');
  } finally {
    output.mockRestore();
    await fixture.close();
  }
});

test('native Mailpit command passes loopback bindings and reports missing binaries safely', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'email-kit-mailpit-'));
  const output = join(directory, 'arguments.txt');
  const originalPath = process.env.PATH;
  try {
    await writeFile(join(directory, 'mailpit'), `#!/bin/sh\nprintf '%s\\n' "$@" > '${output}'\n`, { mode: 0o755 });
    process.env.PATH = directory;
    await startMailpit({ EMAIL_CAPTURE_PORT: '1030', EMAIL_UI_PORT: '8030' });
    expect((await readFile(output, 'utf8')).trim().split('\n')).toEqual([
      '--smtp',
      '127.0.0.1:1030',
      '--listen',
      '127.0.0.1:8030'
    ]);
    await rm(join(directory, 'mailpit'));
    await expect(startMailpit({})).rejects.toThrow(/Install the native mailpit binary/);
  } finally {
    process.env.PATH = originalPath;
    await rm(directory, { recursive: true, force: true });
  }
});

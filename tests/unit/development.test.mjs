import { expect, test, vi } from 'vitest';
import { mailpitConfiguration, runEmailCommand } from '../../src/development.ts';

const live = {
  EMAIL_MODE: 'live',
  EMAIL_ENVIRONMENT: 'production',
  SMTP_FROM: 'sender@example.com',
  SMTP_HOST: 'smtp.example.com',
  SMTP_PORT: '465'
};

test('native Mailpit binds loopback ports with validated overrides', () => {
  expect(mailpitConfiguration({})).toEqual({ smtpPort: 1025, uiPort: 8025 });
  expect(mailpitConfiguration({ EMAIL_CAPTURE_PORT: '1026', EMAIL_UI_PORT: '8026' })).toEqual({
    smtpPort: 1026,
    uiPort: 8026
  });
  for (const port of ['0', '65536', 'oops', '1.5']) {
    expect(() => mailpitConfiguration({ EMAIL_CAPTURE_PORT: port })).toThrow();
  }
});

test('live diagnostics refuse sending without both explicit opt-in and an allowlist', async () => {
  await expect(runEmailCommand(['test'], live)).rejects.toThrow(/Live diagnostics/);
  await expect(runEmailCommand(['test', '--live'], live)).rejects.toThrow(/ALLOWLIST/);
  await expect(
    runEmailCommand(['test'], { ...live, EMAIL_RECIPIENT_ALLOWLIST: 'tester@example.test' })
  ).rejects.toThrow(/Live diagnostics/);
  await expect(runEmailCommand(['invalid'], {})).rejects.toThrow(/Usage/);
});

test('memory diagnostics run without sending real mail or logging content', async () => {
  const output = vi.spyOn(console, 'log').mockImplementation(() => {});
  try {
    await runEmailCommand(['check'], { EMAIL_MODE: 'memory', EMAIL_ENVIRONMENT: 'test' });
    await runEmailCommand(['test'], { EMAIL_MODE: 'memory', EMAIL_ENVIRONMENT: 'test' });
    expect(output.mock.calls).toEqual([
      ['Email configuration and transport check passed'],
      ['Email diagnostic accepted by transport']
    ]);
  } finally {
    output.mockRestore();
  }
});

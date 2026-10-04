import { expect, test } from 'vitest';
import { resolveEmailConfig } from '../../src/environment.ts';

const live = {
  EMAIL_MODE: 'live',
  SMTP_FROM: 'sender@example.com',
  SMTP_HOST: 'smtp.example.com',
  SMTP_PORT: '465',
  SMTP_USER: 'user',
  SMTP_PASSWORD: 'test-only-password',
  EMAIL_RECIPIENT_ALLOWLIST: 'tester@example.test'
};

test('local defaults isolate capture from inherited live credentials', () => {
  const config = resolveEmailConfig(live, { environment: 'development' });
  expect(config.mode).toBe('live');
  const capture = resolveEmailConfig({ ...live, EMAIL_MODE: undefined });
  expect(capture).toMatchObject({
    mode: 'capture',
    environment: 'development',
    smtp: { host: '127.0.0.1', port: 1025, tls: 'none' }
  });
  expect(capture.smtp.auth).toBeUndefined();
  expect(capture.from.address).toBe('no-reply@email-kit.test');
});

test('explicit host environment wins over supplied environment variables', () => {
  const config = resolveEmailConfig({ ...live, EMAIL_ENVIRONMENT: 'development' }, { environment: 'production' });
  expect(config.environment).toBe('production');
  expect(config.smtp.tls).toBe('implicit');
  expect(resolveEmailConfig({ ...live, SMTP_SECURE: 'false', SMTP_PORT: '587' }).smtp.tls).toBe('starttls');
});

test('shared parsing preserves strict capture, TLS and preview safeguards', () => {
  expect(() => resolveEmailConfig({ EMAIL_MODE: 'capture' }, { environment: 'production' })).toThrow(/Production/);
  expect(() => resolveEmailConfig({}, { hosted: true })).toThrow(/Hosted capture/);
  expect(() => resolveEmailConfig({ EMAIL_CAPTURE_HOST: 'capture.example.test' })).toThrow(/approved/);
  expect(
    resolveEmailConfig(
      { EMAIL_CAPTURE_HOST: 'capture.example.test', EMAIL_CAPTURE_HOSTS: ' capture.example.test ' },
      { environment: 'preview', hosted: true }
    ).smtp.host
  ).toBe('capture.example.test');
  expect(() =>
    resolveEmailConfig({ ...live, EMAIL_RECIPIENT_ALLOWLIST: undefined }, { environment: 'preview' })
  ).toThrow(/allowlist/);
  expect(
    resolveEmailConfig({ ...live, EMAIL_RECIPIENT_ALLOWLIST: ' tester@example.test ' }, { environment: 'preview' })
      .recipientAllowlist
  ).toEqual(['tester@example.test']);
  for (const override of [
    { SMTP_SECURE: 'invalid' },
    { SMTP_PORT: '0' },
    { SMTP_PASSWORD: '' },
    { EMAIL_SMTP_TLS: 'none' },
    { EMAIL_ENVIRONMENT: 'invalid' }
  ]) {
    expect(() => resolveEmailConfig({ ...live, ...override })).toThrow();
  }
});

test('memory mode and sender customization need no SMTP credentials', () => {
  expect(
    resolveEmailConfig(
      { EMAIL_MODE: 'memory', EMAIL_ENVIRONMENT: 'test' },
      { fromName: 'Gather', captureFrom: 'no-reply@gather.test' }
    )
  ).toEqual({ mode: 'memory', environment: 'test', from: { name: 'Gather', address: 'no-reply@gather.test' } });
});

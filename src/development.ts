import { spawn } from 'node:child_process';
import { createEmailClient } from './index.js';
import { resolveEmailConfig, type EmailEnvironment, type EmailEnvironmentOptions } from './environment.js';

export function mailpitConfiguration(env: EmailEnvironment) {
  function port(name: string, fallback: number) {
    const value = Number(env[name] || fallback);
    if (!Number.isInteger(value) || value < 1 || value > 65535) {
      throw new Error(`${name} must be a port from 1 to 65535`);
    }
    return value;
  }

  return { smtpPort: port('EMAIL_CAPTURE_PORT', 1025), uiPort: port('EMAIL_UI_PORT', 8025) };
}

export async function startMailpit(env: EmailEnvironment) {
  const { smtpPort, uiPort } = mailpitConfiguration(env);
  const child = spawn('mailpit', ['--smtp', `127.0.0.1:${smtpPort}`, '--listen', `127.0.0.1:${uiPort}`], {
    stdio: 'inherit'
  });
  const interrupt = () => child.kill('SIGINT');
  const terminate = () => child.kill('SIGTERM');
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', terminate);

  try {
    await new Promise<void>((resolve, reject) => {
      child.once('error', () =>
        reject(new Error('Unable to start Mailpit. Install the native mailpit binary and ensure it is on PATH.'))
      );
      child.once('exit', (code, signal) => {
        if (code === 0 || signal === 'SIGINT' || signal === 'SIGTERM') {
          resolve();
        } else {
          reject(new Error('Mailpit exited unsuccessfully'));
        }
      });
    });
  } finally {
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', terminate);
  }
}

/** Runs diagnostics once, awaits shutdown, and never logs credentials or messages. */
export async function runEmailCommand(args: string[], env: EmailEnvironment, options: EmailEnvironmentOptions = {}) {
  const [action, ...flags] = args;
  if (
    !['check', 'test', 'mailpit'].includes(action ?? '') ||
    flags.some((flag) => flag !== '--live') ||
    (action !== 'test' && flags.length)
  ) {
    throw new Error('Usage: email-kit check | test [--live] | mailpit');
  }
  if (action === 'mailpit') {
    await startMailpit(env);
    return;
  }

  const config = resolveEmailConfig(env, options);
  if (
    action === 'test' &&
    config.mode === 'live' &&
    (!flags.includes('--live') || !config.recipientAllowlist?.length)
  ) {
    throw new Error('Live diagnostics require --live and EMAIL_RECIPIENT_ALLOWLIST');
  }

  const client = createEmailClient(config);
  try {
    if (action === 'check') {
      await client.verify();
      console.log('Email configuration and transport check passed');
    } else {
      await client.send({
        to: env.EMAIL_TEST_TO || 'diagnostic@example.test',
        subject: 'Email diagnostic',
        text: 'The shared email client sent this diagnostic message. This is not an account verification or password reset link.'
      });
      console.log('Email diagnostic accepted by transport');
    }
  } finally {
    await client.close();
  }
}

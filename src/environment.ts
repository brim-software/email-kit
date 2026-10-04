import type { EmailConfig, Environment } from './types.js';
import { EmailConfigurationError } from './errors.js';
import { validateConfiguration } from './validation.js';

export type EmailEnvironment = Record<string, string | undefined>;

export type EmailEnvironmentOptions = {
  environment?: Environment;
  hosted?: boolean;
  fromName?: string;
  captureFrom?: string;
};

const list = (value: string | undefined) =>
  value
    ?.split(',')
    .map((item) => item.trim())
    .filter(Boolean);

/** Parse standard email variables. Framework and hosting adapters supply explicit overrides. */
export function resolveEmailConfig(env: EmailEnvironment, options: EmailEnvironmentOptions = {}): EmailConfig {
  const environment =
    options.environment ?? env.EMAIL_ENVIRONMENT ?? (env.NODE_ENV === 'production' ? 'production' : 'development');
  const mode = env.EMAIL_MODE || (environment === 'production' ? 'live' : 'capture');
  const common = {
    environment: environment as Environment,
    from: {
      name: options.fromName ?? env.EMAIL_FROM_NAME ?? 'Email',
      address:
        mode === 'live' ? env.SMTP_FROM ?? env.EMAIL_FROM ?? '' : options.captureFrom ?? 'no-reply@email-kit.test'
    }
  };

  if (mode === 'memory') {
    return validateConfiguration({ ...common, mode });
  }

  if (mode === 'capture') {
    const host = env.EMAIL_CAPTURE_HOST || '127.0.0.1';
    if (options.hosted && ['127.0.0.1', 'localhost', '::1'].includes(host)) {
      throw new EmailConfigurationError('Hosted capture requires EMAIL_CAPTURE_HOST and EMAIL_CAPTURE_HOSTS');
    }
    const captureHosts = list(env.EMAIL_CAPTURE_HOSTS);
    return validateConfiguration({
      ...common,
      mode,
      smtp: { host, port: Number(env.EMAIL_CAPTURE_PORT || 1025), tls: 'none' },
      ...(captureHosts ? { captureHosts } : {})
    });
  }

  if (mode !== 'live') {
    throw new EmailConfigurationError('Invalid email mode');
  }

  const secure = env.SMTP_SECURE ?? 'true';
  if (!['true', 'false'].includes(secure)) {
    throw new EmailConfigurationError('SMTP_SECURE must be true or false');
  }
  const user = env.SMTP_USER ?? env.EMAIL_SMTP_USER;
  const pass = env.SMTP_PASSWORD ?? env.EMAIL_SMTP_PASSWORD;
  const recipientAllowlist = list(env.EMAIL_RECIPIENT_ALLOWLIST);

  return validateConfiguration({
    ...common,
    mode,
    smtp: {
      host: env.SMTP_HOST ?? env.EMAIL_SMTP_HOST ?? '',
      port: Number(env.SMTP_PORT ?? env.EMAIL_SMTP_PORT),
      tls: (env.EMAIL_SMTP_TLS ?? (secure === 'true' ? 'implicit' : 'starttls')) as 'implicit' | 'starttls',
      ...(user || pass ? { auth: { user: user ?? '', pass: pass ?? '' } } : {})
    },
    ...(recipientAllowlist ? { recipientAllowlist } : {})
  });
}

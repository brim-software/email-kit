import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as templates from '../../src/templates.ts';
import { base, codeBase, templateCases } from '../support/templates.mjs';

const cases = templateCases.map(([name, renderer, options]) => [name, templates[renderer], options]);
const contentTemplates = ['announcement', 'official notice', 'notification', 'password changed', 'security change'];
const tokenCases = cases.filter(([name]) => !contentTemplates.includes(name));
const contentCases = cases.filter(([name]) => contentTemplates.includes(name));

const unsafeLinks = [
  'javascript:alert(1)',
  'data:text/html,hello',
  'https://user:pass@example.com',
  'http://example.com',
  'https://evil.example/action',
  'https://example.com.evil.test',
  'https://example.com/\nsecret'
];

test.each(cases)('%s includes matching safe links, body text, and branding', (_name, render, options) => {
  const mail = render(options);

  assert.ok(mail.subject.length);
  assert.ok(mail.text.includes(base.actionUrl));
  assert.match(mail.html, /Example &amp; Co/);
  assert.match(mail.html, /token=abc&amp;next=home/);
  assert.match(mail.html, /role="presentation"/);
  assert.match(mail.html, /color:#000000;font-size:16px/);
  assert.ok(!mail.html.includes('<script'));
});

test.each(tokenCases)('%s requires app-owned expiry wording', (_name, render, options) => {
  assert.ok(render(options).text.includes(base.expirationText));
  assert.throws(() => render({ ...options, expirationText: undefined }), templates.EmailTemplateError);
  assert.throws(() => render({ ...options, expirationText: '' }), templates.EmailTemplateError);
});

test.each(contentCases)('%s does not invent token expiry', (_name, render, options) => {
  const { expirationText, ...contentOptions } = options;

  assert.ok(!render(contentOptions).text.includes('expires'));
});

test.each(cases)('%s rejects unsafe, insecure, and off-origin links', (_name, render, options) => {
  for (const actionUrl of unsafeLinks) {
    assert.throws(() => render({ ...options, actionUrl }), templates.EmailTemplateError);
  }
});

test('local HTTP needs explicit opt-in and an exact origin policy', () => {
  const local = {
    ...base,
    actionUrl: 'http://localhost:3100/verify',
    linkPolicy: { allowLocalHttp: true, allowedOrigins: ['http://localhost:3100'] }
  };

  assert.ok(templates.renderVerificationEmail(local).text.includes(local.actionUrl));
  assert.throws(() => templates.renderVerificationEmail({ ...local, linkPolicy: { allowLocalHttp: false } }));
  assert.throws(() =>
    templates.renderVerificationEmail({
      ...local,
      actionUrl: 'http://remote.example/verify',
      linkPolicy: { allowLocalHttp: true }
    })
  );
  assert.throws(() => templates.renderVerificationEmail({ ...base, linkPolicy: { allowedOrigins: [] } }));
  assert.throws(() =>
    templates.renderVerificationEmail({
      ...base,
      linkPolicy: { allowedOrigins: ['https://example.com/path'] }
    })
  );
});

test.each(cases)('%s escapes caller content and rejects header and style injection', (_name, render, options) => {
  const attack = '<img src=x onerror="alert(1)">';
  const mail = render({
    ...options,
    brand: { name: attack, footerText: attack },
    copy: { heading: attack, introduction: attack, actionLabel: attack, securityText: attack }
  });

  assert.ok(!mail.html.includes('<img'));
  assert.ok(mail.html.includes('&lt;img'));
  assert.ok(mail.text.includes(attack));
  assert.throws(() => render({ ...options, subject: 'Hello\r\nBcc: private@example.com' }));
  assert.throws(() => render({ ...options, brand: { name: 'Example', accentColor: 'red;display:none' } }));
});

test('language attributes reject injection', () => {
  assert.throws(() => templates.renderVerificationEmail({ ...base, language: 'en" onclick="x' }));
});

test('official notices preserve paragraphs and preferences without making delivery claims', () => {
  const options = {
    ...base,
    senderName: 'Community',
    title: 'Meeting <details>',
    body: 'First & next.\n\nSecond <script>.\nLast line.',
    preferencesUrl: 'https://example.com/settings'
  };
  const mail = templates.renderOfficialNoticeEmail(options);

  assert.match(mail.html, /Official notice/);
  assert.match(mail.html, /Second &lt;script&gt;.<br>Last line/);
  assert.ok(mail.text.includes(options.body));
  assert.ok(mail.text.includes(options.preferencesUrl));
  assert.ok(!mail.text.includes('legally delivered'));
  assert.throws(() =>
    templates.renderAnnouncementEmail({ ...options, preferencesUrl: 'https://other.example/settings' })
  );

  const notificationOptions = templateCases.find(([name]) => name === 'notification')[2];

  assert.throws(() =>
    templates.renderNotificationEmail({ ...notificationOptions, preferencesUrl: 'javascript:alert(1)' })
  );
});

test.each(cases)('%s allows translated copy and metadata', (_name, render, options) => {
  const mail = render({
    ...options,
    subject: 'Custom subject',
    language: 'fr',
    copy: {
      heading: 'Bonjour',
      introduction: 'Une mise à jour.',
      actionLabel: 'Continuer',
      securityText: 'Texte de sécurité.',
      eyebrow: 'Compte',
      preheader: 'Aperçu',
      fallbackText: 'Copiez ce lien :',
      preferencesLabel: 'Préférences'
    }
  });

  assert.equal(mail.subject, 'Custom subject');
  assert.match(mail.html, /<html lang="fr">/);

  for (const value of ['Bonjour', 'Une mise à jour.', 'Continuer', 'Texte de sécurité.']) {
    assert.ok(mail.text.includes(value));
  }

  assert.ok(mail.html.includes('Aperçu'));
});

test('password and security notifications do not claim app security actions by default', () => {
  const { expirationText, ...options } = base;
  void expirationText;
  const password = templates.renderPasswordChangedEmail(options);
  assert.ok(!password.text.includes('sessions'));
  assert.ok(password.text.includes('was changed'));
  const customized = templates.renderPasswordChangedEmail({
    ...options,
    summary: 'Existing sessions were revoked.',
    context: 'Contact your administrator.'
  });
  assert.ok(customized.text.includes('Existing sessions were revoked.'));
  assert.ok(customized.text.includes('Contact your administrator.'));
  assert.throws(() => templates.renderSecurityChangeEmail({ ...options, change: '' }), templates.EmailTemplateError);
});

test('code email shows the code large, with no button and no link, and says when it expires', () => {
  const mail = templates.renderCodeEmail(codeBase);

  assert.equal(mail.subject, 'Your Example & Co sign-in code');
  assert.ok(mail.text.includes('Your code: 482761'));
  assert.ok(mail.text.includes(codeBase.expirationText));
  assert.ok(mail.text.includes(codeBase.securityText));
  assert.match(mail.html, /Example &amp; Co/);
  assert.match(mail.html, />482761</);
  assert.match(mail.html, /<h1[^>]*>Your sign-in code<\/h1>/);
  assert.match(mail.html, /Type this code on the screen where you asked for it\./);
  assert.ok(!mail.html.includes('<a '));
  assert.ok(!mail.html.includes('href'));
  assert.ok(!/https?:\/\//.test(mail.text));
  assert.ok(!mail.html.includes('<script'));
});

test('code email requires app-owned expiry wording', () => {
  assert.throws(
    () => templates.renderCodeEmail({ ...codeBase, expirationText: undefined }),
    templates.EmailTemplateError
  );
  assert.throws(() => templates.renderCodeEmail({ ...codeBase, expirationText: '' }), templates.EmailTemplateError);
  assert.throws(() => templates.renderCodeEmail({ ...codeBase, securityText: '' }), templates.EmailTemplateError);
});

test.each(['', '123', '12345678901', '12 34', '12-34', '<b>12</b>', '12\n34', 'abc"def', undefined, 482761])(
  'code email refuses the code %j',
  (code) => {
    assert.throws(() => templates.renderCodeEmail({ ...codeBase, code }), templates.EmailTemplateError);
  }
);

test.each(['1234', 'AB12cd', '0123456789'])('code email accepts the code %s', (code) => {
  assert.ok(templates.renderCodeEmail({ ...codeBase, code }).text.includes(`Your code: ${code}`));
});

test('code email allows translated copy and metadata', () => {
  const mail = templates.renderCodeEmail({
    ...codeBase,
    subject: 'Votre code',
    language: 'fr',
    heading: 'Votre code de connexion',
    introduction: 'Saisissez ce code.',
    copy: { codeLabel: 'Votre code', eyebrow: 'Code', preheader: 'Aperçu' }
  });

  assert.equal(mail.subject, 'Votre code');
  assert.match(mail.html, /<html lang="fr">/);
  assert.match(mail.html, /Votre code de connexion/);
  assert.match(mail.html, />Votre code</);
  assert.ok(mail.text.includes('Votre code: 482761'));
});

test('a message still needs a button or a code, and a button still needs its label', () => {
  const { actionUrl, ...noButton } = templateCases.find(([name]) => name === 'action')[2];

  assert.ok(actionUrl);
  assert.throws(() => templates.renderActionEmail(noButton), templates.EmailTemplateError);
  assert.throws(
    () =>
      templates.renderActionEmail({ ...templateCases.find(([name]) => name === 'action')[2], actionLabel: undefined }),
    templates.EmailTemplateError
  );
});

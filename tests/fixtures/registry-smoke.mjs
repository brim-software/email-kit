import assert from 'node:assert/strict';
import { createEmailClient, resolveEmailConfig } from '@brim-software/email-kit';
import {
  renderVerificationEmail,
  renderAnnouncementEmail,
  renderPasswordChangedEmail,
  renderSecurityChangeEmail
} from '@brim-software/email-kit/templates';

const client = createEmailClient({
  mode: 'memory',
  environment: 'test',
  from: { address: 'sender@example.test' }
});
const message = renderVerificationEmail({
  brand: { name: 'External app' },
  actionUrl: 'https://example.com/verify',
  expirationText: 'Expires in 1 hour.'
});

await client.send({ to: 'member@example.test', ...message });

assert.equal(client.getMessages().length, 1);
assert.ok(client.getMessages()[0].html.includes('External app'));
assert.ok(
  renderAnnouncementEmail({
    brand: { name: 'External app' },
    senderName: 'Community',
    title: 'News',
    body: 'Hello',
    actionUrl: 'https://example.com/news'
  }).text.includes('Hello')
);

await client.close();
console.log('Anonymous registry install, template imports, and sending passed');

assert.equal(resolveEmailConfig({ EMAIL_MODE: 'memory', EMAIL_ENVIRONMENT: 'test' }).mode, 'memory');
assert.ok(
  renderPasswordChangedEmail({
    brand: { name: 'External app' },
    actionUrl: 'https://example.com/recover'
  }).text.includes('was changed')
);
assert.ok(
  renderSecurityChangeEmail({
    brand: { name: 'External app' },
    actionUrl: 'https://example.com/security',
    change: 'Passkey added'
  }).text.includes('Passkey added')
);

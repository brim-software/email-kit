# Email templates

Available from version 0.2.0 through `@brim-software/email-kit/templates`. Version 0.1.0 provides the transport only. Version 0.3.0 adds security-change and password-changed notifications. Version 0.5.0 adds account security emails with ready words for each event.

Each renderer returns `{ subject, text, html }`. Render independently of the email transport, then pass the result to `client.send({ to, ...message })`. No framework, database, filesystem, environment variable, or network access is required to render.

## Template catalog

| Renderer                            | Purpose                                                       | Required content beyond brand and action URL                                                                        |
| ----------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `renderVerificationEmail`           | Account email verification and resend                         | `expirationText`                                                                                                    |
| `renderPasswordChangedEmail`        | Password change notification                                  | Optional `summary`, `context`, `actionLabel`; app supplies recovery URL                                             |
| `renderSecurityChangeEmail`         | Credential/security change notification                       | `change`; optional `context`, `actionLabel`                                                                         |
| `renderAccountSecurityEmail`        | Passkey, second step, recovery code or sign-in method changed | `event`; optional `recipientFirstName`, `ifNotYou`, `subject`, `heading`, `summary`, `actionLabel`                  |
| `renderPasswordResetEmail`          | Requested password recovery                                   | `expirationText`                                                                                                    |
| `renderInvitationEmail`             | Generic invitation                                            | `resourceName`, `expirationText`; optional `inviterName`                                                            |
| `renderOrganizationInvitationEmail` | Company/team membership invitation                            | `organizationName`, `expirationText`; optional `inviterName`                                                        |
| `renderProjectInvitationEmail`      | Project access invitation                                     | `organizationName`, `projectName`, `expirationText`; optional `inviterName`                                         |
| `renderPortalInvitationEmail`       | Community/resident portal invitation                          | `communityName`, `expirationText`                                                                                   |
| `renderAnnouncementEmail`           | Community content with a protected portal link                | `senderName`, `title`, plain-text `body`; optional `preferencesUrl`                                                 |
| `renderOfficialNoticeEmail`         | Same layout with official-notice classification               | Same as announcement; classification does not establish legal delivery                                              |
| `renderNotificationEmail`           | Task/activity updates                                         | `subject`, `heading`, `summary`; optional `context`, `details`, `actionLabel`, `preferencesUrl`                     |
| `renderActionEmail`                 | Custom action message                                         | `subject`, `heading`, `introduction`, `actionLabel`, `expirationText`, `securityText`                               |
| `renderCodeEmail`                   | One-time code typed into the app (no link)                    | `code` (4 to 10 letters or digits), `expirationText`, `securityText`; optional `subject`, `heading`, `introduction` |

Subjects can be overridden on every renderer. Notifications cover task assignment, submission, changes requested, approval, help requested, and declined tasks through app-supplied wording. Renderers do not infer event recipients or trigger sends.

## Configuration

```ts
import { renderVerificationEmail } from '@brim-software/email-kit/templates';

const message = renderVerificationEmail({
  brand: {
    name: 'Your app',
    accentColor: '#abd03f',
    tagline: 'A useful place to get things done.',
    footerText: 'Sent by Your app.'
  },
  actionUrl: verificationUrl, // Created by the application/auth provider.
  expirationText: 'This verification link will expire in 24 hours.',
  linkPolicy: { allowedOrigins: ['https://app.example.com'] },
  subject: 'Confirm your account',
  copy: {
    heading: 'Welcome aboard',
    introduction: 'Confirm your email to finish setting up your account.',
    actionLabel: 'Confirm Email',
    preheader: 'One quick step to finish setting up your account.'
  }
});
await email.send({ to: recipient, ...message });
```

`brand.name` is required. `accentColor` accepts six-digit hex colors; the button automatically chooses black or white text for contrast. Optional `tagline` and `footerText` are escaped plain text. Images and external fonts are not required for the layout.

`copy` supports `heading`, `introduction`, `actionLabel`, `securityText`, `eyebrow`, `preheader`, `fallbackText`, and `preferencesLabel`. Unspecified values use the template defaults. `language` sets the HTML language tag (default `en`); applications supply translated text. Defaults are English and right-to-left layout is not supported in this release.

Announcements accept plain text with paragraphs and line breaks. Notification `details` is a list of `{ label, value }` entries. No template accepts raw HTML, CSS, or executable content. Use custom copy and structured values instead. Layout geometry is deliberately consistent across applications; brand colors and content are configurable.

## Links, expiry, and privacy

HTTPS is required by default for every action and preferences link. Credentials, unsafe URL schemes, control characters, and remote HTTP links are rejected. For local development only, use `linkPolicy: { allowLocalHttp: true, allowedOrigins: ['http://localhost:3100'] }`. The local HTTP option accepts only localhost, 127.0.0.1, and ::1.

Configure `allowedOrigins` from trusted application settings, never from request input. It applies to every rendered link. Without it, any HTTPS origin is accepted; the application is responsible for approving the destination. Exact origins include the port and have no path or trailing slash. Add a separate approved origin when preferences live elsewhere.

`expirationText` is required for token-based templates. The application must generate secure tokens, enforce real expiry and single use, validate the account and intended action, rate-limit requests, and avoid logging token URLs. Prefer expiry wording based on the token's actual deadline if delivery may be delayed. Rendering neither validates the token nor changes its lifetime. Ordinary announcement and notification links rely on current authenticated authorization and need no invented expiry.

All content passed to a template may be visible outside the application in an inbox. Supply only content approved for that recipient. A preferences link is a navigation link, not an automatic unsubscribe endpoint or a `List-Unsubscribe` header. Applications own opt-out enforcement, audience snapshots, official-notice rules, and current-access checks. Opening a link must not silently grant membership or change permissions.

## Preview and client compatibility

```sh
npm run preview:templates
# Open .previews/index.html in a browser.
```

The gallery includes verification/reset/security examples and every account security event for three brands, every invitation variant, announcements, official notices, six task-notification examples, a custom action, and a long-content layout check. It uses synthetic URLs and never sends mail. Every example includes separate HTML and plain-text files. Run `node examples/template-previews.mjs /your/output/path` after building to choose an output directory.

Design uses a fluid single-column table layout, a 560px content cap, inline styles, system fonts, large buttons, visible fallback links, and an Outlook conditional width wrapper. Brand names, long URLs, and body text wrap on narrow screens. Borders and corner rounding may degrade gracefully in older clients.

Browser viewport checks cannot establish compatibility with every mail client. Before release, inspect captured test messages in Gmail, Outlook, and Apple Mail, including mobile, dark mode, and images disabled. Do not claim universal client certification based on the preview gallery. There are no tracking pixels or remote image dependencies.

## Security notifications

```ts
import { renderPasswordChangedEmail, renderSecurityChangeEmail } from '@brim-software/email-kit/templates';

renderPasswordChangedEmail({
  brand: { name: 'Your app' },
  actionUrl: 'https://app.example.com/recover',
  linkPolicy: { allowedOrigins: ['https://app.example.com'] },
  // Supply this only if your application actually revokes sessions:
  summary: 'Your password changed and existing sessions were signed out.',
  context: 'If you did not make this change, secure your account and contact support.'
});

renderSecurityChangeEmail({
  brand: { name: 'Your app' },
  change: 'Passkey added',
  actionUrl: 'https://app.example.com/security',
  linkPolicy: { allowedOrigins: ['https://app.example.com'] }
});
```

These are notifications, not token-consuming workflows. They require no expiry
wording and do not revoke sessions, remove credentials, or enforce recovery.
Default copy makes no claim that those actions occurred. Customize subject,
summary (password-changed), context, action label, and common copy as needed.

### Account security emails

`renderAccountSecurityEmail` has ready words for each event, so an application
only says what happened:

```ts
import { renderAccountSecurityEmail } from '@brim-software/email-kit/templates';

renderAccountSecurityEmail({
  brand: { name: 'Your app' },
  event: { type: 'passkey-added', passkeyName: passkey.name },
  recipientFirstName: 'Sam',
  actionUrl: 'https://app.example.com/security',
  linkPolicy: { allowedOrigins: ['https://app.example.com'] },
  ifNotYou: 'If this was not you, remove that passkey under Security and contact support.'
});
```

| `event.type`             | Also takes                   |
| ------------------------ | ---------------------------- |
| `passkey-added`          | Optional `passkeyName`       |
| `passkey-removed`        | Optional `passkeyName`       |
| `second-step-on`         |                              |
| `second-step-off`        |                              |
| `recovery-codes-created` |                              |
| `recovery-code-used`     | `codesLeft`, a whole number  |
| `sign-in-method-linked`  | `methodName`, such as Google |
| `sign-in-method-removed` | `methodName`                 |

The ready words claim only the event. If your application also signed out other
devices or ended the old recovery codes, say so in your own `summary`, which
takes the place of the whole ready summary, the greeting included.

`actionUrl` opens a page of your application. Never pass a sign-in link, a
one-time code or a recovery code: these emails reach whoever reads the inbox.
Names are escaped and kept to one line.

## Verification

The maintained template cases cover every renderer with unit checks for content,
escaping, customization, and allowed links, plus Chromium desktop/mobile layout
checks. The preview gallery includes security notifications for all three brands.
Packed-consumer tests verify public imports and declarations. These checks do
not certify Gmail, Outlook, Apple Mail, or dark-mode inbox rendering.

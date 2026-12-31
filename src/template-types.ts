/** Optional, framework-independent email rendering. Apps own identity and authorization. */
export type EmailBrand = {
  name: string;
  accentColor?: string;
  tagline?: string;
  footerText?: string;
};

export type EmailLinkPolicy = {
  /** Exact permitted origins, applied to every action and preferences link. */
  allowedOrigins?: readonly string[];
  /** Explicit development opt-in; only localhost, 127.0.0.1, and ::1 may use HTTP. */
  allowLocalHttp?: boolean;
};

export type RenderedEmail = {
  subject: string;
  text: string;
  html: string;
};

export type EmailCopy = {
  heading?: string;
  introduction?: string;
  actionLabel?: string;
  securityText?: string;
  eyebrow?: string;
  preheader?: string;
  fallbackText?: string;
  preferencesLabel?: string;
  /** The small label above a one-time code. */
  codeLabel?: string;
};

export type BaseEmailOptions = {
  brand: EmailBrand;
  linkPolicy?: EmailLinkPolicy;
  copy?: EmailCopy;
  /** HTML language tag. Supply matching translated copy; no automatic translation. */
  language?: string;
};

export type ActionEmailOptions = BaseEmailOptions & {
  actionUrl: string;
  subject: string;
  heading: string;
  introduction: string;
  actionLabel: string;
  expirationText: string;
  securityText: string;
};

export type AccountEmailOptions = BaseEmailOptions & {
  actionUrl: string;
  expirationText: string;
  subject?: string;
};

export type InvitationEmailOptions = AccountEmailOptions & {
  resourceName: string;
  inviterName?: string;
};

export type OrganizationInvitationEmailOptions = AccountEmailOptions & {
  organizationName: string;
  inviterName?: string;
};

export type ProjectInvitationEmailOptions = OrganizationInvitationEmailOptions & { projectName: string };

export type PortalInvitationEmailOptions = AccountEmailOptions & { communityName: string };

export type AnnouncementEmailOptions = BaseEmailOptions & {
  senderName: string;
  title: string;
  body: string;
  actionUrl: string;
  subject?: string;
  /** Optional application-owned preference route; this does not itself unsubscribe. */
  preferencesUrl?: string;
};

export type NotificationEmailOptions = BaseEmailOptions & {
  subject: string;
  heading: string;
  summary: string;
  actionUrl: string;
  actionLabel?: string;
  context?: string;
  details?: readonly {
    label: string;
    value: string;
  }[];
  preferencesUrl?: string;
};

export type EmailLayoutOptions = BaseEmailOptions & {
  subject: string;
  eyebrow: string;
  heading: string;
  introduction: string;
  /** A message has a button (`actionUrl` with `actionLabel`), a one-time `code`, or both. */
  actionUrl?: string;
  actionLabel?: string;
  /** A one-time code the person types into the application. Shown large; never turned into a link. */
  code?: string;
  securityText: string;
  expirationText?: string;
  context?: string;
  details?: readonly {
    label: string;
    value: string;
  }[];
  body?: string;
  preferencesUrl?: string;
};

export type SecurityChangeEmailOptions = BaseEmailOptions & {
  actionUrl: string;
  change: string;
  subject?: string;
  context?: string;
  actionLabel?: string;
};

export type PasswordChangedEmailOptions = BaseEmailOptions & {
  actionUrl: string;
  subject?: string;
  summary?: string;
  context?: string;
  actionLabel?: string;
};

/** What happened to how someone signs in. Names are the person's own words or a provider's name, such as Google. */
export type AccountSecurityEvent =
  | { type: 'passkey-added' | 'passkey-removed'; passkeyName?: string }
  | { type: 'second-step-on' | 'second-step-off' | 'recovery-codes-created' }
  | { type: 'recovery-code-used'; codesLeft: number }
  | { type: 'sign-in-method-linked' | 'sign-in-method-removed'; methodName: string };

export type AccountSecurityEmailOptions = BaseEmailOptions & {
  event: AccountSecurityEvent;
  /** A page of the application. Never put a code or a link that signs in here. */
  actionUrl: string;
  /** Greets the person in the ready summary. */
  recipientFirstName?: string;
  /** What to do when the person did not do this. */
  ifNotYou?: string;
  subject?: string;
  heading?: string;
  /** Takes the place of the whole ready summary, the greeting included. */
  summary?: string;
  actionLabel?: string;
};

export type CodeEmailOptions = BaseEmailOptions & {
  /** The one-time code, 4 to 10 letters or digits. The application creates it, stores it, and enforces its expiry, its attempts and its single use. */
  code: string;
  expirationText: string;
  securityText: string;
  subject?: string;
  heading?: string;
  introduction?: string;
};

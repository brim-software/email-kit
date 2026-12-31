import type { AccountSecurityEvent } from './template-types.js';
import { EmailTemplateError, requireText } from './template-validation.js';

/** `what` continues a sentence that may start with the person's name, so it begins in lower case. */
type EventWords = { subject: string; heading: string; what: string };

// Direction overrides could make a name read as other words than the ones it holds.
const DIRECTION_OVERRIDES = /[\u202A-\u202E\u2066-\u2069]/g;

/** A name people chose themselves: kept to one line. */
export function oneLine(value: string, label: string): string {
  requireText(value, label);
  const line = value
    .replace(DIRECTION_OVERRIDES, '')
    // eslint-disable-next-line no-control-regex -- Control characters have no place in a name.
    .replace(/[\s\x00-\x1f\x7f]+/g, ' ')
    .trim();
  requireText(line, label);

  return line;
}

function passkeyWords(verb: 'added to' | 'removed from', account: string, passkeyName: string | undefined): EventWords {
  const name = passkeyName === undefined ? '' : ` (${oneLine(passkeyName, 'Passkey name')})`;

  return {
    subject: `A passkey was ${verb} ${account}`,
    heading: verb === 'added to' ? 'Passkey added' : 'Passkey removed',
    what: `a passkey${name} was ${verb} ${account}.`
  };
}

function secondStepWords(state: 'on' | 'off', account: string): EventWords {
  return {
    subject: `The second step was turned ${state} for ${account}`,
    heading: `Second step ${state}`,
    what: `the second step when signing in was turned ${state} for ${account}.`
  };
}

function usedCodeWords(codesLeft: number, account: string): EventWords {
  if (!Number.isInteger(codesLeft) || codesLeft < 0) {
    throw new EmailTemplateError('Recovery codes left must be a whole number, zero or more');
  }

  const left =
    codesLeft === 0 ? 'no recovery codes' : codesLeft === 1 ? '1 recovery code' : `${codesLeft} recovery codes`;

  return {
    subject: `A recovery code was used for ${account}`,
    heading: 'Recovery code used',
    what: `a recovery code was used for ${account}. You have ${left} left.`
  };
}

function signInMethodWords(verb: 'linked to' | 'removed from', account: string, methodName: string): EventWords {
  const method = oneLine(methodName, 'Sign-in method name');

  return {
    subject: `${method} was ${verb} ${account}`,
    heading: `${method} ${verb === 'linked to' ? 'linked' : 'removed'}`,
    what: `${method} was ${verb} ${account} as a way to sign in.`
  };
}

/** Claims only the event: what else the application did, such as signing out other devices, is for the application to say. */
export function accountSecurityWords(event: AccountSecurityEvent, brandName: string): EventWords {
  const account = `your ${brandName} account`;

  switch (event?.type) {
    case 'passkey-added':
      return passkeyWords('added to', account, event.passkeyName);
    case 'passkey-removed':
      return passkeyWords('removed from', account, event.passkeyName);
    case 'second-step-on':
      return secondStepWords('on', account);
    case 'second-step-off':
      return secondStepWords('off', account);
    case 'recovery-codes-created':
      return {
        subject: `New recovery codes were made for ${account}`,
        heading: 'New recovery codes',
        what: `new recovery codes were made for ${account}.`
      };
    case 'recovery-code-used':
      return usedCodeWords(event.codesLeft, account);
    case 'sign-in-method-linked':
      return signInMethodWords('linked to', account, event.methodName);
    case 'sign-in-method-removed':
      return signInMethodWords('removed from', account, event.methodName);
    default:
      throw new EmailTemplateError('Unknown account security event');
  }
}

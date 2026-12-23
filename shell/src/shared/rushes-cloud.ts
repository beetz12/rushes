import { z } from 'zod';

/**
 * Rushes Cloud is the hosted sharing service for paid users. Free users share
 * to storage they own (the self-host Worker or an S3/R2 bucket). The desktop
 * app signs in with a device code: the app asks Rushes Cloud for a code, the
 * user approves it in their browser, and the app receives a token that works
 * with the same share protocol as the self-host Worker.
 *
 * The service URL can be overridden with RUSHES_CLOUD_URL (for testing).
 */
export const RUSHES_CLOUD_URL = 'https://rushes-browser.nexai-rushes.workers.dev';
export const RUSHES_CLOUD_API = '/desktop/v1';

export const rushesCloudConfigSchema = z.object({
  desktopSharing: z.boolean(),
  accountURL: z.url().optional(),
});
export type RushesCloudConfig = z.infer<typeof rushesCloudConfigSchema>;

export const deviceCodeSchema = z.object({
  deviceCode: z.string().min(32).max(256),
  userCode: z.string().regex(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/),
  verificationURL: z.url(),
  interval: z.number().int().min(1).max(60),
  expiresIn: z.number().int().min(60).max(1800),
});
export type DeviceCode = z.infer<typeof deviceCodeSchema>;

export const deviceTokenSchema = z.object({
  token: z.string().min(32).max(512),
  workerURL: z.url(),
  account: z.object({ email: z.email() }),
});
export type DeviceToken = z.infer<typeof deviceTokenSchema>;

/** What the sign-in shows while it runs. */
export type RushesCloudState =
  | { state: 'checking' }
  | { state: 'idle' }
  | { state: 'waiting'; userCode: string; verificationURL: string }
  | { state: 'connected'; email: string }
  | { state: 'failed'; code: string; message: string };

/** Poll answers from the token endpoint that mean "keep waiting". */
export const PENDING_CODES = new Set(['AUTHORIZATION_PENDING', 'SLOW_DOWN']);

/** Plain words for each way sign-in can end without a token. */
export function signInFailureMessage(code: string): string {
  switch (code) {
    case 'ACCESS_DENIED':
      return 'Sign-in was cancelled in the browser.';
    case 'EXPIRED_TOKEN':
      return 'The sign-in code expired. Start again.';
    case 'NOT_ENTITLED':
      return 'This account does not have a Rushes Cloud plan yet. Choose a plan in your browser, then sign in again.';
    case 'DESKTOP_SHARING_CLOSED':
      return 'Rushes Cloud is not open for desktop sharing yet. You can share to your own storage instead.';
    case 'NETWORK':
      return 'Rushes Cloud could not be reached. Check your connection and try again.';
    default:
      return 'Sign-in did not finish. Try again.';
  }
}

/**
 * The service must only send the user, and the app's uploads, to its own
 * origin over HTTPS. A response that points anywhere else is refused.
 */
export function sameOrigin(base: string, candidate: string, allowLocalHTTP = false): boolean {
  try {
    const a = new URL(base),
      b = new URL(candidate);
    const local =
      allowLocalHTTP && b.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(b.hostname);
    return (b.protocol === 'https:' || local) && a.origin === b.origin;
  } catch {
    return false;
  }
}

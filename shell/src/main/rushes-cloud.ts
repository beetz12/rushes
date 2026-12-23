import {
  PENDING_CODES,
  RUSHES_CLOUD_API,
  deviceCodeSchema,
  deviceTokenSchema,
  rushesCloudConfigSchema,
  sameOrigin,
  signInFailureMessage,
  type RushesCloudState,
} from '../shared/rushes-cloud';

type Fetch = typeof fetch;

export interface RushesCloudDeps {
  base: string;
  version: string;
  fetch?: Fetch;
  openExternal(url: string): unknown;
  /** Saves the sharing settings; the token never leaves the main process. */
  save(settings: {
    provider: 'worker';
    workerURL: string;
    token: string;
    service: 'rushes-cloud';
    accountEmail: string;
  }): Promise<unknown>;
  emit(state: RushesCloudState): void;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  allowLocalHTTP?: boolean;
}

/** Rushes Cloud answers `{ error: { code } }`; a bare `{ code }` is accepted too. */
function errorCode(data: Record<string, unknown>): string {
  const nested = (data.error as { code?: unknown } | undefined)?.code;
  return String(nested ?? data.code ?? '');
}

class SignInError extends Error {
  constructor(readonly code: string) {
    super(signInFailureMessage(code));
  }
}

/** Device-code sign-in to Rushes Cloud. One sign-in runs at a time. */
export class RushesCloudSignIn {
  private running: AbortController | null = null;
  private readonly fetcher: Fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;

  constructor(private readonly deps: RushesCloudDeps) {
    this.fetcher = deps.fetch ?? fetch;
    this.sleep = deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.now = deps.now ?? Date.now;
  }

  private url(path: string) {
    return `${this.deps.base.replace(/\/$/, '')}${RUSHES_CLOUD_API}${path}`;
  }

  private async call(path: string, body: unknown, signal?: AbortSignal) {
    let response: Response;
    try {
      response = await this.fetcher(this.url(path), {
        method: body === undefined ? 'GET' : 'POST',
        headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: 'error',
        cache: 'no-store',
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
          : AbortSignal.timeout(15000),
      });
    } catch (error) {
      if (signal?.aborted) throw new SignInError('CANCELLED');
      throw new SignInError('NETWORK');
    }
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: response.ok, status: response.status, data };
  }

  /** Whether Rushes Cloud currently accepts desktop sign-ins. */
  async available(): Promise<boolean> {
    try {
      const result = await this.call('/config', undefined);
      if (!result.ok) return false;
      return rushesCloudConfigSchema.parse(result.data).desktopSharing;
    } catch {
      return false;
    }
  }

  cancel() {
    this.running?.abort();
    this.running = null;
  }

  /** Runs the whole sign-in and reports each state through `emit`. */
  async start(): Promise<RushesCloudState> {
    this.cancel();
    const controller = new AbortController();
    this.running = controller;
    const finish = (state: RushesCloudState) => {
      if (this.running === controller) this.running = null;
      this.deps.emit(state);
      return state;
    };
    try {
      this.deps.emit({ state: 'checking' });
      const config = await this.call('/config', undefined, controller.signal);
      const open =
        config.ok && rushesCloudConfigSchema.safeParse(config.data).data?.desktopSharing === true;
      if (!open) throw new SignInError('DESKTOP_SHARING_CLOSED');
      const started = await this.call(
        '/device',
        { client: 'rushes-desktop', version: this.deps.version },
        controller.signal,
      );
      if (!started.ok) throw new SignInError(errorCode(started.data) || 'UNKNOWN');
      const device = deviceCodeSchema.parse(started.data);
      if (!sameOrigin(this.deps.base, device.verificationURL, this.deps.allowLocalHTTP))
        throw new SignInError('UNTRUSTED_RESPONSE');
      this.deps.emit({
        state: 'waiting',
        userCode: device.userCode,
        verificationURL: device.verificationURL,
      });
      await this.deps.openExternal(device.verificationURL);
      const deadline = this.now() + device.expiresIn * 1000;
      let interval = device.interval * 1000;
      while (this.now() < deadline) {
        await this.sleep(interval);
        if (controller.signal.aborted) throw new SignInError('CANCELLED');
        if (this.now() >= deadline) break;
        const polled = await this.call(
          '/token',
          { deviceCode: device.deviceCode },
          controller.signal,
        );
        const code = errorCode(polled.data);
        if (!polled.ok && PENDING_CODES.has(code)) {
          if (code === 'SLOW_DOWN') interval += 5000;
          continue;
        }
        if (!polled.ok) throw new SignInError(code || 'UNKNOWN');
        const token = deviceTokenSchema.parse(polled.data);
        if (!sameOrigin(this.deps.base, token.workerURL, this.deps.allowLocalHTTP))
          throw new SignInError('UNTRUSTED_RESPONSE');
        await this.deps.save({
          provider: 'worker',
          workerURL: token.workerURL,
          token: token.token,
          service: 'rushes-cloud',
          accountEmail: token.account.email,
        });
        return finish({ state: 'connected', email: token.account.email });
      }
      throw new SignInError('EXPIRED_TOKEN');
    } catch (error) {
      const code = error instanceof SignInError ? error.code : 'UNKNOWN';
      if (code === 'CANCELLED') return finish({ state: 'idle' });
      return finish({ state: 'failed', code, message: signInFailureMessage(code) });
    }
  }
}

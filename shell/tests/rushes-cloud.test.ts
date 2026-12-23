import { describe, expect, it, vi } from 'vitest';
import { RushesCloudSignIn } from '../src/main/rushes-cloud';
import { sameOrigin, signInFailureMessage } from '../src/shared/rushes-cloud';

const BASE = 'https://cloud.example.test';
const DEVICE = {
  deviceCode: 'd'.repeat(40),
  userCode: 'ABCD-EF12',
  verificationURL: `${BASE}/desktop/connect?code=ABCD-EF12`,
  interval: 5,
  expiresIn: 600,
};
const TOKEN = {
  token: 't'.repeat(48),
  workerURL: `${BASE}/desktop/v1/w`,
  account: { email: 'owner@example.test' },
};

type Reply = { status: number; body: unknown };
function server(routes: Record<string, Reply | Reply[]>) {
  const calls: { path: string; body: unknown }[] = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const path = new URL(url).pathname;
    calls.push({ path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const route = routes[path];
    // A list replies in order, then keeps repeating its last reply.
    const reply = Array.isArray(route) ? (route.length > 1 ? route.shift() : route[0]) : route;
    if (!reply) return new Response('{}', { status: 404 });
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  });
  return { fetch: fetch as unknown as typeof globalThis.fetch, calls };
}
function signIn(routes: Record<string, Reply | Reply[]>, extra = {}) {
  const { fetch, calls } = server(routes);
  const saved: unknown[] = [],
    opened: string[] = [],
    states: unknown[] = [];
  let clock = 0;
  const client = new RushesCloudSignIn({
    base: BASE,
    version: '0.2.7',
    fetch,
    openExternal: (url) => opened.push(url),
    save: async (settings) => saved.push(settings),
    emit: (state) => states.push(state),
    sleep: async (ms) => {
      clock += ms;
    },
    now: () => clock,
    ...extra,
  });
  return { client, calls, saved, opened, states };
}
const open = { status: 200, body: { desktopSharing: true } };

describe('Rushes Cloud sign-in', () => {
  it('opens the browser, waits for approval and saves a Worker setting', async () => {
    const t = signIn({
      '/desktop/v1/config': open,
      '/desktop/v1/device': { status: 200, body: DEVICE },
      '/desktop/v1/token': [
        { status: 428, body: { error: { code: 'AUTHORIZATION_PENDING', message: 'Waiting' } } },
        { status: 200, body: TOKEN },
      ],
    });
    const result = await t.client.start();
    expect(result).toEqual({ state: 'connected', email: 'owner@example.test' });
    expect(t.opened).toEqual([DEVICE.verificationURL]);
    expect(t.saved).toEqual([
      {
        provider: 'worker',
        workerURL: TOKEN.workerURL,
        token: TOKEN.token,
        service: 'rushes-cloud',
        accountEmail: 'owner@example.test',
      },
    ]);
    expect(t.states).toContainEqual({
      state: 'waiting',
      userCode: 'ABCD-EF12',
      verificationURL: DEVICE.verificationURL,
    });
    expect(t.calls.filter((c) => c.path === '/desktop/v1/token')).toHaveLength(2);
    expect(t.calls.find((c) => c.path === '/desktop/v1/device')?.body).toEqual({
      client: 'rushes-desktop',
      version: '0.2.7',
    });
  });
  it('says so when Rushes Cloud is not open, without opening the browser', async () => {
    const t = signIn({ '/desktop/v1/config': { status: 200, body: { desktopSharing: false } } });
    const result = await t.client.start();
    expect(result).toMatchObject({ state: 'failed', code: 'DESKTOP_SHARING_CLOSED' });
    expect(t.opened).toEqual([]);
    expect(await t.client.available()).toBe(false);
  });
  it('treats a missing service as closed', async () => {
    const t = signIn({});
    expect(await t.client.available()).toBe(false);
  });
  it('refuses a sign-in page or Worker on another origin', async () => {
    const elsewhere = signIn({
      '/desktop/v1/config': open,
      '/desktop/v1/device': {
        status: 200,
        body: { ...DEVICE, verificationURL: 'https://evil.example/connect' },
      },
    });
    expect(await elsewhere.client.start()).toMatchObject({
      state: 'failed',
      code: 'UNTRUSTED_RESPONSE',
    });
    expect(elsewhere.opened).toEqual([]);
    const worker = signIn({
      '/desktop/v1/config': open,
      '/desktop/v1/device': { status: 200, body: DEVICE },
      '/desktop/v1/token': { status: 200, body: { ...TOKEN, workerURL: 'https://evil.example/w' } },
    });
    expect(await worker.client.start()).toMatchObject({
      state: 'failed',
      code: 'UNTRUSTED_RESPONSE',
    });
    expect(worker.saved).toEqual([]);
  });
  it('reports a denied sign-in and an account without a plan', async () => {
    for (const code of ['ACCESS_DENIED', 'NOT_ENTITLED']) {
      const t = signIn({
        '/desktop/v1/config': open,
        '/desktop/v1/device': { status: 200, body: DEVICE },
        '/desktop/v1/token': { status: 403, body: { code } },
      });
      expect(await t.client.start()).toEqual({
        state: 'failed',
        code,
        message: signInFailureMessage(code),
      });
      expect(t.saved).toEqual([]);
    }
  });
  it('slows down when asked and stops when the code expires', async () => {
    const t = signIn({
      '/desktop/v1/config': open,
      '/desktop/v1/device': { status: 200, body: { ...DEVICE, expiresIn: 60 } },
      '/desktop/v1/token': [
        { status: 429, body: { code: 'SLOW_DOWN' } },
        { status: 428, body: { code: 'AUTHORIZATION_PENDING' } },
      ],
    });
    expect(await t.client.start()).toMatchObject({ state: 'failed', code: 'EXPIRED_TOKEN' });
    // 5 s, then 10 s steps after SLOW_DOWN: 5, 15, 25, ... within 60 s.
    expect(t.calls.filter((c) => c.path === '/desktop/v1/token').length).toBe(6);
  });
  it('reports a network failure in plain words', async () => {
    const t = signIn(
      {},
      {
        fetch: (async () => {
          throw new TypeError('fetch failed');
        }) as unknown as typeof fetch,
      },
    );
    expect(await t.client.start()).toMatchObject({ state: 'failed', code: 'NETWORK' });
  });
  it('accepts only same-origin HTTPS, or local HTTP when allowed', () => {
    expect(sameOrigin(BASE, `${BASE}/x`)).toBe(true);
    expect(sameOrigin(BASE, 'http://cloud.example.test/x')).toBe(false);
    expect(sameOrigin('http://127.0.0.1:8787', 'http://127.0.0.1:8787/x', true)).toBe(true);
    expect(sameOrigin('http://127.0.0.1:8787', 'http://127.0.0.1:8787/x')).toBe(false);
    expect(sameOrigin(BASE, 'not a url')).toBe(false);
  });
});

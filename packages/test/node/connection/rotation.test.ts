import Connection from '@weaviate/core/connection';
import { AuthAccessTokenCredentials, OidcAuthenticator } from '@weaviate/core/connection/auth';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// An identity provider that rotates refresh tokens: every refresh_token grant returns a new
// refresh token and invalidates the one that was just used.
const rotatingProvider = (firstToken: string) => {
  let valid = firstToken;
  let n = 1;
  const seen: string[] = [];
  const externalPost = vi.fn((_url: string, params: URLSearchParams) => {
    const sent = params.get('refresh_token')!;
    seen.push(sent);
    if (sent !== valid) return Promise.reject(new Error('invalid_grant: refresh token already used'));
    n += 1;
    valid = `rt${n}`;
    return Promise.resolve({ access_token: `at${n}`, expires_in: 30, refresh_token: valid });
  });
  const http: any = {
    externalGet: vi.fn(() => Promise.resolve({ token_endpoint: 'http://idp/token' })),
    externalPost,
  };
  return { http, seen };
};

const localConfig = { href: 'http://idp/.well-known/openid-configuration', clientId: 'c', scopes: [] };

describe('OidcAuthenticator with a rotating refresh token', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const make = (http: any) =>
    new OidcAuthenticator(
      http,
      new AuthAccessTokenCredentials({ accessToken: 'at1', expiresIn: 1, refreshToken: 'rt1' })
    );

  const makeConnection = (http: any, silentRefresh = true) => {
    const conn = new Connection({
      scheme: 'http',
      host: 'localhost',
      authClientSecret: new AuthAccessTokenCredentials({
        accessToken: 'at1',
        expiresIn: 1,
        refreshToken: 'rt1',
        silentRefresh,
      }),
    });
    vi.spyOn(conn.http, 'getRaw').mockResolvedValue({
      status: 200,
      json: () => Promise.resolve(localConfig),
    });
    vi.spyOn(conn.http, 'externalGet').mockImplementation(http.externalGet);
    vi.spyOn(conn.http, 'externalPost').mockImplementation(http.externalPost);
    return conn;
  };

  it('shares a refresh across concurrent logins with a single-use refresh token', async () => {
    const { http, seen } = rotatingProvider('rt1');
    const conn = makeConnection(http, false);

    const results = await Promise.allSettled([conn.login(), conn.login(), conn.login()]);

    expect(results).toEqual([
      { status: 'fulfilled', value: 'at2' },
      { status: 'fulfilled', value: 'at2' },
      { status: 'fulfilled', value: 'at2' },
    ]);
    expect(seen).toEqual(['rt1']);
  });

  it('shares an in-flight silent refresh with logins and later timer ticks', async () => {
    const { http, seen } = rotatingProvider('rt1');
    const conn = makeConnection(http);
    await conn.login();

    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const respond = http.externalPost.getMockImplementation()!;
    http.externalPost.mockImplementationOnce((url: string, params: URLSearchParams) =>
      respond(url, params).then(async (response: unknown) => {
        await pending;
        return response;
      })
    );

    try {
      await vi.advanceTimersByTimeAsync(30_000);
      const result = Promise.allSettled([conn.login()]);
      await vi.advanceTimersByTimeAsync(30_000);
      finish();

      expect(await result).toEqual([{ status: 'fulfilled', value: 'at3' }]);
      expect(seen).toEqual(['rt1', 'rt2']);
    } finally {
      finish();
      conn.oidcAuth?.stopTokenRefresh();
    }
  });

  it('uses the latest foreground refresh token on the next silent refresh', async () => {
    const { http, seen } = rotatingProvider('rt1');
    const conn = makeConnection(http);
    try {
      await conn.login();
      await vi.advanceTimersByTimeAsync(29_000);
      await conn.login();
      await vi.advanceTimersByTimeAsync(1_000);

      expect(seen).toEqual(['rt1', 'rt2', 'rt3']);
      expect(conn.oidcAuth?.getAccessToken()).toBe('at4');
    } finally {
      conn.oidcAuth?.stopTokenRefresh();
    }
  });

  it('allows a new login after a shared refresh fails', async () => {
    const { http, seen } = rotatingProvider('rt1');
    const conn = makeConnection(http, false);
    http.externalPost.mockRejectedValueOnce(new Error('idp down'));

    const results = await Promise.allSettled([conn.login(), conn.login(), conn.login()]);
    expect(results.map((result) => result.status)).toEqual(['rejected', 'rejected', 'rejected']);
    expect(http.externalPost).toHaveBeenCalledTimes(1);

    expect(await conn.login()).toBe('at2');
    expect(seen).toEqual(['rt1']);
  });

  it('sends the latest refresh token on each silent refresh', async () => {
    const { http, seen } = rotatingProvider('rt1');
    const auth = make(http);
    await auth.refresh(localConfig);
    await vi.advanceTimersByTimeAsync(30_000);
    await vi.advanceTimersByTimeAsync(30_000);
    auth.stopTokenRefresh();
    expect(seen).toEqual(['rt1', 'rt2', 'rt3']);
    expect(auth.getAccessToken()).toBe('at4');
  });

  it('sends the latest refresh token when login re-authenticates after expiry', async () => {
    const { http, seen } = rotatingProvider('rt1');
    const auth = make(http);
    await auth.refresh(localConfig);
    auth.stopTokenRefresh();
    await auth.refresh(localConfig);
    auth.stopTokenRefresh();
    expect(seen).toEqual(['rt1', 'rt2']);
  });
});

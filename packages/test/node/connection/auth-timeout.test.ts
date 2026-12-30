import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { WeaviateRequestTimeoutError, WeaviateStartUpError } from '@weaviate/core/errors';
import { httpClient } from '@weaviate/core/connection/http';
import weaviate, {
  AuthAccessTokenCredentials,
  AuthClientCredentials,
  AuthUserPasswordCredentials,
} from '@weaviate/node';

describe('OIDC HTTP request deadlines', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const requests = {
    discovery: () => httpClient({ host: 'http://weaviate.test' }).externalGet('https://issuer.test/openid'),
    token: () =>
      httpClient({ host: 'http://weaviate.test' }).externalPost(
        'https://issuer.test/token',
        new URLSearchParams({ grant_type: 'client_credentials' }),
        'application/x-www-form-urlencoded'
      ),
  };

  it.each(Object.keys(requests) as (keyof typeof requests)[])(
    'aborts a stalled %s request after five seconds',
    async (kind) => {
      vi.useFakeTimers();
      let requestSignal: AbortSignal | null | undefined;
      vi.stubGlobal(
        'fetch',
        vi.fn((_input: unknown, init?: RequestInit) => {
          requestSignal = init?.signal;
          return new Promise<Response>((_resolve, reject) => {
            requestSignal?.addEventListener('abort', () => reject(requestSignal?.reason), { once: true });
          });
        })
      );

      const result = requests[kind]().catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(4_999);
      expect(requestSignal?.aborted).not.toBe(true);
      await vi.advanceTimersByTimeAsync(1);
      expect(requestSignal?.aborted).toBe(true);
      const error = await result;
      expect(error).toBeInstanceOf(WeaviateRequestTimeoutError);
      expect(error).toHaveProperty('message', expect.stringContaining(`OIDC ${kind} request`));
    }
  );

  it.each(Object.keys(requests) as (keyof typeof requests)[])(
    'clears the deadline after a successful %s request',
    async (kind) => {
      vi.useFakeTimers();
      const payload = { access_token: 'example-token' };
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(payload))));

      expect(await requests[kind]()).toEqual(payload);
      expect(vi.getTimerCount()).toBe(0);
    }
  );

  const stubTokenEndpoint = (respond: (request: Request) => Promise<Response>) => {
    vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      const { url, method } = request;
      if (url === 'http://localhost:8080/v1/.well-known/openid-configuration') {
        return Promise.resolve(Response.json({ clientId: 'client', href: 'https://issuer.test/openid' }));
      }
      if (url === 'https://issuer.test/openid') {
        return Promise.resolve(Response.json({ token_endpoint: 'https://issuer.test/token' }));
      }
      if (url === 'https://issuer.test/token' && method === 'POST') {
        return respond(request);
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    });
  };

  const stallUntilAborted = ({ signal }: Request) =>
    new Promise<Response>((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });

  it('identifies the OIDC token request when startup times out', async () => {
    vi.useFakeTimers();
    stubTokenEndpoint(stallUntilAborted);
    const authCredentials = new AuthClientCredentials({ clientSecret: 'secret' });

    const result = weaviate.connectToLocal({ authCredentials }).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(5_000);
    const error = await result;
    expect(error).toBeInstanceOf(WeaviateStartUpError);
    expect(error).toHaveProperty('message', expect.stringContaining('OIDC token request'));
  });

  it.each([
    ['client_credentials', new AuthClientCredentials({ clientSecret: 'secret' })],
    ['password', new AuthUserPasswordCredentials({ username: 'user', password: 'password' })],
    [
      'refresh_token',
      new AuthAccessTokenCredentials({ accessToken: 'old', expiresIn: 1, refreshToken: 'rt' }),
    ],
  ] as const)('propagates %s token timeouts through getConnectionDetails', async (_, authCredentials) => {
    vi.useFakeTimers();
    stubTokenEndpoint(stallUntilAborted);
    const client = await weaviate.connectToLocal({ authCredentials, skipInitChecks: true });
    onTestFinished(() => client.close());

    const result = client.getConnectionDetails().catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await result).toBeInstanceOf(WeaviateRequestTimeoutError);
  });

  it('still wraps a token rejection from the provider', async () => {
    stubTokenEndpoint(() => Promise.resolve(new Response('invalid_client', { status: 401 })));
    const client = await weaviate.connectToLocal({
      authCredentials: new AuthClientCredentials({ clientSecret: 'wrong' }),
      skipInitChecks: true,
    });
    onTestFinished(() => client.close());

    await expect(client.getConnectionDetails()).rejects.toThrow(
      /failed to refresh access token: .*invalid_client/
    );
  });
});

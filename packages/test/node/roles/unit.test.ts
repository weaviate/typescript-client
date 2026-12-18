import weaviate, { WeaviateClient } from '@weaviate/node';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('alias permission scopes', () => {
  let client: WeaviateClient;

  beforeEach(async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 200 })));
    client = await weaviate.connectToCustom({ skipInitChecks: true });
  });

  afterEach(async () => {
    await client.close();
    vi.unstubAllGlobals();
  });

  it('keeps each collection when creating a role for the same alias', async () => {
    const role = await client.roles.create(
      'alias-reader',
      weaviate.permissions.aliases({
        alias: '*',
        collection: ['Books', 'Movies'],
        read: true,
      })
    );

    expect(role.aliasPermissions).toEqual([
      { alias: '*', collection: 'Books', actions: ['read_aliases'] },
      { alias: '*', collection: 'Movies', actions: ['read_aliases'] },
    ]);
  });

  it.each(['byName', 'listAll'] as const)(
    'preserves different actions for each collection in %s',
    async (method) => {
      const response = {
        name: 'alias-editor',
        permissions: [
          { aliases: { alias: '*', collection: 'Books' }, action: 'read_aliases' },
          { aliases: { alias: '*', collection: 'Movies' }, action: 'delete_aliases' },
          { aliases: { alias: '*', collection: 'Books' }, action: 'update_aliases' },
        ],
      };
      vi.mocked(fetch).mockResolvedValueOnce(Response.json(method === 'listAll' ? [response] : response));

      const role =
        method === 'listAll'
          ? (await client.roles.listAll())['alias-editor']
          : await client.roles.byName('alias-editor');

      expect(role.aliasPermissions).toEqual([
        { alias: '*', collection: 'Books', actions: ['read_aliases', 'update_aliases'] },
        { alias: '*', collection: 'Movies', actions: ['delete_aliases'] },
      ]);
    }
  );

  it('combines omitted and explicit wildcard collection scopes', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({
        name: 'alias-editor',
        permissions: [
          { aliases: { alias: 'Library' }, action: 'read_aliases' },
          { aliases: { alias: 'Library', collection: '*' }, action: 'update_aliases' },
        ],
      })
    );

    const role = await client.roles.byName('alias-editor');

    expect(role.aliasPermissions).toEqual([
      { alias: 'Library', collection: '*', actions: ['read_aliases', 'update_aliases'] },
    ]);
  });

  it('keeps different aliases on the same collection separate', async () => {
    const role = await client.roles.create(
      'alias-reader',
      weaviate.permissions.aliases({
        alias: ['Library', 'Cinema'],
        collection: 'Books',
        read: true,
      })
    );

    expect(role.aliasPermissions).toEqual([
      { alias: 'Library', collection: 'Books', actions: ['read_aliases'] },
      { alias: 'Cinema', collection: 'Books', actions: ['read_aliases'] },
    ]);
  });
});

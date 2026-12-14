import { Map } from '@weaviate/core/roles/util';
import { describe, expect, it } from 'vitest';

const aliasPermission = (action: string, alias: string, collection?: string) => ({
  action,
  aliases: { alias, ...(collection !== undefined ? { collection } : {}) },
});

const read = (permissions: any[]) => Map.roleFromWeaviate({ name: 'r', permissions } as any).aliasPermissions;

describe('Unit testing of alias permission mapping', () => {
  it('keeps the same alias pattern on different collections apart', () => {
    expect(
      read([aliasPermission('read_aliases', '*', 'Books'), aliasPermission('read_aliases', '*', 'Movies')])
    ).toEqual([
      { alias: '*', collection: 'Books', actions: ['read_aliases'] },
      { alias: '*', collection: 'Movies', actions: ['read_aliases'] },
    ]);
  });

  it('groups the actions of one alias and collection into a single permission', () => {
    expect(
      read([
        aliasPermission('read_aliases', 'Shared', 'Books'),
        aliasPermission('create_aliases', 'Shared', 'Books'),
        aliasPermission('read_aliases', 'Shared', 'Movies'),
      ])
    ).toEqual([
      { alias: 'Shared', collection: 'Books', actions: ['read_aliases', 'create_aliases'] },
      { alias: 'Shared', collection: 'Movies', actions: ['read_aliases'] },
    ]);
  });

  it('keeps different aliases on the same collection apart', () => {
    expect(
      read([aliasPermission('read_aliases', 'A', 'Books'), aliasPermission('read_aliases', 'B', 'Books')])
    ).toEqual([
      { alias: 'A', collection: 'Books', actions: ['read_aliases'] },
      { alias: 'B', collection: 'Books', actions: ['read_aliases'] },
    ]);
  });

  it('defaults a missing collection to the wildcard and merges it with an explicit wildcard', () => {
    expect(read([aliasPermission('read_aliases', 'A'), aliasPermission('update_aliases', 'A', '*')])).toEqual(
      [{ alias: 'A', collection: '*', actions: ['read_aliases', 'update_aliases'] }]
    );
  });

  it('rejects an alias permission without an alias', () => {
    expect(() => read([{ action: 'read_aliases', aliases: { collection: 'Books' } }])).toThrow(
      'Alias permission missing an alias'
    );
  });
});

/* eslint-disable @typescript-eslint/no-non-null-assertion */
/* eslint-disable @typescript-eslint/no-non-null-asserted-optional-chain */
/* eslint-disable no-await-in-loop */
import { BackupCreateArgs } from '@weaviate/core/backup/types';
import { WeaviateBackupFailed } from '@weaviate/core/errors';
import { Backend } from '@weaviate/core/v2/backup';
import weaviate, { Collection, WeaviateClient } from '@weaviate/node';
import { afterAll, beforeAll, describe, expect, it, test } from 'vitest';
import { requireAtLeast } from '../../version';

// These must run sequentially because Weaviate is not capable of running multiple backups at the same time
describe('Integration testing of backups', () => {
  const clientPromise = weaviate.connectToLocal({
    port: 8090,
    grpcPort: 50061,
  });

  const getCollection = (client: WeaviateClient) => client.collections.use('TestBackupCollection');

  beforeAll(() =>
    clientPromise.then((client) =>
      Promise.all([
        client.collections.create({ name: 'TestBackupClient' }).then((col) => col.data.insert()),
        client.collections.create({ name: 'TestBackupCollection' }).then((col) => col.data.insert()),
      ])
    )
  );

  afterAll(() =>
    clientPromise.then((client) =>
      Promise.all([
        client.collections.delete('TestBackupClient'),
        client.collections.delete('TestBackupCollection'),
      ])
    )
  );

  const testClientWaitForCompletion = async (client: WeaviateClient) => {
    const res = await client.backup.create({
      backupId: `test-backup-${randomBackupId()}`,
      backend: 'filesystem',
      waitForCompletion: true,
    });
    expect(res.status).toBe('SUCCESS');
    return client;
  };

  const testClientNoWaitForCompletion = async (client: WeaviateClient) => {
    const res = await client.backup.create({
      backupId: `test-backup-${randomBackupId()}`,
      backend: 'filesystem',
    });
    expect(res.status).toBe('STARTED');
    const status = await client.backup.getCreateStatus({
      backupId: res.id as string,
      backend: res.backend as 'filesystem',
    });
    expect(status).not.toBe('SUCCESS'); // can be 'STARTED' or 'TRANSFERRING' depending on the speed of the test machine

    // wait to complete so that other tests can run without colliding with Weaviate's lack of simultaneous backups
    let wait = true;
    while (wait) {
      const { status, error } = await client.backup.getCreateStatus({
        backupId: res.id as string,
        backend: res.backend as Backend,
      });
      if (status === 'SUCCESS') {
        wait = false;
      }
      if (status === 'FAILED') {
        throw new Error(`Backup creation failed: ${error}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    return client;
  };

  const testCollectionWaitForCompletion = async (collection: Collection) => {
    const res = await collection.backup.create({
      backupId: `test-backup-${randomBackupId()}`,
      backend: 'filesystem',
      waitForCompletion: true,
    });
    expect(res.status).toBe('SUCCESS');
    expect(res.collections).toEqual(['TestBackupCollection']);
    return collection;
  };

  const testCollectionNoWaitForCompletion = async (collection: Collection) => {
    const res = await collection.backup.create({
      backupId: `test-backup-${randomBackupId()}`,
      backend: 'filesystem',
    });
    expect(res.status).toBe('STARTED');
    expect(res.collections).toEqual(['TestBackupCollection']);
    const status = await collection.backup.getCreateStatus({
      backupId: res.id as string,
      backend: res.backend as 'filesystem',
    });
    expect(status).not.toBe('SUCCESS'); // can be 'STARTED' or 'TRANSFERRING' depending on the speed of the test machine

    // wait to complete so that other tests can run without colliding with Weaviate's lack of simultaneous backups
    let wait = true;
    while (wait) {
      const { status, error } = await collection.backup.getCreateStatus({
        backupId: res.id as string,
        backend: res.backend as Backend,
      });
      if (status === 'SUCCESS') {
        wait = false;
      }
      if (status === 'FAILED') {
        throw new Error(`Backup creation failed: ${error}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    return collection;
  };

  it('run', () =>
    clientPromise
      .then(testClientWaitForCompletion)
      .then(testClientNoWaitForCompletion)
      .then(getCollection)
      .then(testCollectionWaitForCompletion)
      .then(testCollectionNoWaitForCompletion));

  requireAtLeast(1, 32, 0).describe('overwrite alias', () => {
    test('overwriteAlias=true', async () => {
      const client = await clientPromise;

      const things = await client.collections.create({ name: 'ThingsTrue' });
      await client.alias.create({ collection: things.name, alias: `${things.name}Alias` });

      const backup = await client.backup.create({
        backend: 'filesystem',
        backupId: randomBackupId(),
        includeCollections: [things.name],
        waitForCompletion: true,
      });

      await client.collections.delete(things.name);
      await client.alias.delete(`${things.name}Alias`);

      // Change alias to point to a different collection
      const inventory = await client.collections.create({ name: 'InventoryTrue' });
      await client.alias.create({ collection: inventory.name, alias: `${things.name}Alias` });

      // Restore backup with overwriteAlias=true
      await client.backup.restore({
        backend: 'filesystem',
        backupId: backup.id,
        includeCollections: [things.name],
        waitForCompletion: true,
        config: { overwriteAlias: true },
      });

      // Assert: alias points to the original collection
      const alias = await client.alias.get(`${things.name}Alias`);
      expect(alias.collection).toEqual(things.name);
    });

    // Skip until server regression is fixed for overwriteAlias=false backups
    test.skip('overwriteAlias=false', async () => {
      const client = await clientPromise;

      const things = await client.collections.create({ name: 'ThingsFalse' });
      await client.alias.create({ collection: things.name, alias: `${things.name}Alias` });

      const backup = await client.backup.create({
        backend: 'filesystem',
        backupId: randomBackupId(),
        includeCollections: [things.name],
        waitForCompletion: true,
      });

      await client.collections.delete(things.name);
      await client.alias.delete(`${things.name}Alias`);

      // Change alias to point to a different collection
      const inventory = await client.collections.create({ name: 'InventoryFalse' });
      await client.alias.create({ collection: inventory.name, alias: `${things.name}Alias` });

      // Restore backup with overwriteAlias=true
      const restored = client.backup.restore({
        backend: 'filesystem',
        backupId: backup.id,
        includeCollections: [things.name],
        waitForCompletion: true,
        config: { overwriteAlias: false },
      });

      // Assert: fails with "alias already exists" error
      await expect(restored).rejects.toThrowError(WeaviateBackupFailed);
    });

    it('cleanup', async () => {
      await clientPromise.then(async (c) => {
        await Promise.all(
          ['ThingsTrue', 'ThingsFalse', 'InventoryTrue', 'InventoryFalse'].map((name) =>
            c.collections.delete(name).catch((e) => {})
          )
        );
        await c.alias.delete('ThingsFalseAlias').catch((e: any) => {});
        await c.alias.delete('ThingsTrueAlias').catch((e: any) => {});
      });
    });
  });

  requireAtLeast(1, 32, 0).it('get all exising backups', async () => {
    await clientPromise.then(async (client) => {
      await client.collections.create({ name: 'TestListBackups' }).then((col) => col.data.insert());

      const wantBackups: string[] = [];
      for (let i = 0; i < 3; i++) {
        wantBackups.push(
          await client.backup
            .create({
              backupId: randomBackupId(),
              backend: 'filesystem',
              includeCollections: ['TestListBackups'],
              waitForCompletion: true,
            })
            .then((res) => res.id)
        );
      }

      const gotBackups: string[] = await client.backup
        .list('filesystem')
        .then((res) => res.map((bu) => bu.id));

      // There may be other backups created in other tests;
      expect(gotBackups.length).toBeGreaterThanOrEqual(wantBackups.length);
      expect(gotBackups).toEqual(expect.arrayContaining(wantBackups));
    });
  });

  requireAtLeast(1, 33, 2).it('get all backups in ascending order', async () => {
    await clientPromise.then(async (client) => {
      await client.collections.create({ name: 'TestListBackupsAsc' }).then((col) => col.data.insert());

      const wantBackups: string[] = [];
      for (let i = 0; i < 3; i++) {
        wantBackups.push(
          await client.backup
            .create({
              backupId: randomBackupId(),
              backend: 'filesystem',
              includeCollections: ['TestListBackupsAsc'],
              waitForCompletion: true,
            })
            .then((res) => res.id)
        );
      }

      const sortAscending = true;
      const gotBackups = await client.backup.list('filesystem', { startedAtAsc: sortAscending });

      // There may be other backups created in other tests;
      expect(gotBackups.length).toBeGreaterThanOrEqual(wantBackups.length);
      // Expect the backups to be sorted in ascending order
      expect(
        gotBackups.every((value, idx, a) => idx === 0 || a[idx - 1].startedAt! <= value.startedAt!)
      ).toBe(sortAscending);
    });
  });

  requireAtLeast(1, 37, 0).describe('incremental backups', () => {
    it('creates and restores an incremental backup on top of a base backup', async () => {
      const client = await clientPromise;
      const collection = await client.collections
        .create({ name: 'TestIncrementalBackup' })
        .then((col) => col.data.insert().then(() => col));

      const base = await client.backup.create({
        backupId: randomBackupId(),
        backend: 'filesystem',
        includeCollections: [collection.name],
        waitForCompletion: true,
      });
      expect(base.status).toBe('SUCCESS');

      await collection.data.insert();

      const incremental = await client.backup.create({
        backupId: randomBackupId(),
        backend: 'filesystem',
        includeCollections: [collection.name],
        incrementalBaseBackupId: base.id,
        waitForCompletion: true,
      });
      expect(incremental.status).toBe('SUCCESS');

      await client.collections.delete(collection.name);
      const restored = await client.backup.restore({
        backupId: incremental.id,
        backend: 'filesystem',
        includeCollections: [collection.name],
        waitForCompletion: true,
      });
      expect(restored.status).toBe('SUCCESS');
      await expect(collection.length()).resolves.toBe(2);

      await client.collections.delete(collection.name);
    });

    it('sends the base backup ID to the server', async () => {
      const client = await clientPromise;
      await expect(
        client.backup.create({
          backupId: randomBackupId(),
          backend: 'filesystem',
          includeCollections: ['TestBackupCollection'],
          incrementalBaseBackupId: 'does-not-exist',
        })
      ).rejects.toThrow(/could not fetch base backup/);
    });
  });

  // The CI backup server has no RBAC, DB users or dedupe flag, so it rejects each option it receives.
  requireAtLeast(1, 40, 0).it.each<{ name: string; args: Partial<BackupCreateArgs>; error: RegExp }>([
    { name: 'includeRoles', args: { includeRoles: ['custom-*'] }, error: /RBAC is not enabled/ },
    { name: 'includeUsers', args: { includeUsers: ['alice'] }, error: /dynamic DB users are not enabled/ },
    {
      name: 'dedupeReplicas',
      args: { config: { dedupeReplicas: true } },
      error: /dedupeReplicas is not enabled on this cluster/,
    },
  ])('sends $name to the server', async ({ args, error }) => {
    const client = await clientPromise;
    await expect(
      client.backup.create({
        backupId: randomBackupId(),
        backend: 'filesystem',
        includeCollections: ['TestBackupCollection'],
        ...args,
      })
    ).rejects.toThrow(error);
  });

  function randomBackupId() {
    return 'backup-id-' + Math.floor(Math.random() * Number.MAX_SAFE_INTEGER);
  }
});

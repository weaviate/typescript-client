import weaviate, { WeaviateClient } from '@weaviate/node';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { listen, makeGrpcApp, makeRestApp } from '../mocks.js';

describe('Runtime property indexes', () => {
  let client: WeaviateClient;
  let close: () => Promise<unknown>;
  const path = '/v1/schema/Articles/properties/title/index/searchable';
  const task = { status: 'STARTED', taskId: 'task-1' };
  let requestedTenants: unknown;
  const state = {
    collection: 'Articles',
    properties: [{ name: 'title', indexes: [{ type: 'searchable', status: 'indexing', taskId: 'task-1' }] }],
  };

  beforeAll(async () => {
    const app = makeRestApp('1.41.0');
    app.use(express.json());
    app.get('/v1/schema/Articles/indexes', (_, res) => res.json(state));
    app.put(path, (req, res) => {
      if (req.body.tokenization === 'field') return res.status(202).json(task);
      if (Object.keys(req.body).length === 0) return res.json({ status: 'NO_OP' });
      return res.sendStatus(400);
    });
    app.post(`${path}/rebuild`, (req, res) => {
      requestedTenants = req.query.tenants;
      res.status(202).json(task);
    });
    app.post(`${path}/cancel`, (_, res) => res.status(202).json({ status: 'CANCELLED', taskId: 'task-1' }));
    ({ close } = await listen(app, makeGrpcApp(), 8934, 'localhost:8935'));
    client = await weaviate.connectToLocal({ port: 8934, grpcPort: 8935 });
  });

  afterAll(async () => {
    client.close();
    await close();
  });

  it('returns the current configuration and task progress', async () => {
    const config = client.collections.use('Articles').config;
    expect(await config.getInvertedIndexes()).toEqual(state);
  });

  it('distinguishes a submitted change from an unchanged index', async () => {
    const config = client.collections.use('Articles').config;
    expect(await config.updateInvertedIndex('title', 'searchable', { tokenization: 'field' })).toEqual(task);
    expect(await config.updateInvertedIndex('title', 'searchable')).toEqual({ status: 'NO_OP' });
  });

  it('scopes rebuilds to explicit or bound tenants', async () => {
    const collection = client.collections.use('Articles');
    const config = collection.config;
    expect(await config.rebuildInvertedIndex('title', 'searchable', { tenants: ['one', 'two'] })).toEqual(
      task
    );
    expect(requestedTenants).toBe('one,two');
    await collection.withTenant('one').config.rebuildInvertedIndex('title', 'searchable');
    expect(requestedTenants).toBe('one');
    await config.rebuildInvertedIndex('title', 'searchable');
    expect(requestedTenants).toBeUndefined();
  });

  it('returns the cancellation result', async () => {
    const config = client.collections.use('Articles').config;
    expect(await config.cancelInvertedIndexTask('title', 'searchable')).toEqual({
      status: 'CANCELLED',
      taskId: 'task-1',
    });
  });

  it('rejects an empty tenant selection', async () => {
    const config = client.collections.use('Articles').config;
    await expect(config.rebuildInvertedIndex('title', 'searchable', { tenants: [] })).rejects.toThrow(
      'tenants'
    );
  });
});

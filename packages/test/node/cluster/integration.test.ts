import weaviate, { WeaviateClient } from '@weaviate/node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

describe('Integration testing of the client.cluster methods', () => {
  let client: WeaviateClient;

  const one = 'TestClusterCollectionOne';
  const two = 'TestClusterCollectionTwo';

  afterAll(async () => {
    await (await client).collections.delete(one);
  });

  beforeAll(async () => {
    client = await weaviate.connectToLocal();
    return Promise.all([client.collections.create({ name: one }), client.collections.create({ name: two })]);
  });

  it('should return the default node statuses', async () => {
    const nodes = await client.cluster.nodes();
    expect(nodes).toBeDefined();
    expect(nodes.length).toBeGreaterThan(0);
    expect(nodes[0].gitHash).toBeDefined();
    expect(nodes[0].version).toBeDefined();
    expect(nodes[0].status).toEqual('HEALTHY');
    expect(nodes[0].stats).toBeUndefined();
    expect(nodes[0].shards).toBeNull();
    expect(nodes[0].batchStats.queueLength).toBeGreaterThanOrEqual(0);
    expect(nodes[0].batchStats.ratePerSecond).toBeGreaterThanOrEqual(0);
  });

  it('should return the minimal node statuses', async () => {
    const nodes = await client.cluster.nodes({ output: 'minimal' });
    expect(nodes).toBeDefined();
    expect(nodes.length).toBeGreaterThan(0);
    expect(nodes[0].gitHash).toBeDefined();
    expect(nodes[0].version).toBeDefined();
    expect(nodes[0].status).toEqual('HEALTHY');
    expect(nodes[0].stats).toBeUndefined();
    expect(nodes[0].shards).toBeNull();
    expect(nodes[0].batchStats.queueLength).toBeGreaterThanOrEqual(0);
    expect(nodes[0].batchStats.ratePerSecond).toBeGreaterThanOrEqual(0);
  });

  it('should return the verbose node statuses', async () => {
    const nodes = await client.cluster.nodes({ output: 'verbose' });
    expect(nodes).toBeDefined();
    expect(nodes.length).toBeGreaterThan(0);
    expect(nodes[0].gitHash).toBeDefined();
    expect(nodes[0].version).toBeDefined();
    expect(nodes[0].status).toEqual('HEALTHY');
    expect(nodes[0].stats.shardCount).toBeDefined();
    expect(nodes[0].stats.objectCount).toBeDefined();
    expect(nodes[0].shards.length).toBeGreaterThanOrEqual(0);
    expect(nodes[0].batchStats.queueLength).toBeGreaterThanOrEqual(0);
    expect(nodes[0].batchStats.ratePerSecond).toBeGreaterThanOrEqual(0);
  });

  it('should return the node statuses for a specific collection', async () => {
    const nodes = await client.cluster.nodes({ collection: one, output: 'verbose' });
    expect(nodes).toBeDefined();
    expect(nodes.length).toBeGreaterThan(0);
    expect(nodes[0].gitHash).toBeDefined();
    expect(nodes[0].version).toBeDefined();
    expect(nodes[0].status).toEqual('HEALTHY');
    expect(nodes[0].stats.shardCount).toBeDefined();
    expect(nodes[0].stats.objectCount).toBeDefined();
    expect(nodes[0].shards.length).toBeGreaterThanOrEqual(0);
    expect(nodes[0].batchStats.queueLength).toBeGreaterThanOrEqual(0);
    expect(nodes[0].batchStats.ratePerSecond).toBeGreaterThanOrEqual(0);
  });
});

describe('Integration testing of the client.cluster replication methods', () => {
  let client: WeaviateClient;

  const collectionName = 'TestClusterReplication';

  beforeAll(async () => {
    client = await weaviate.connectToLocal({ port: 8087, grpcPort: 50058 });
    await client.collections.delete(collectionName);
    await client.collections.create({
      name: collectionName,
      sharding: weaviate.configure.sharding({ desiredCount: 1 }),
    });
  });

  afterAll(async () => {
    await client.cluster.replications.deleteAll();
    await client.collections.delete(collectionName);
  });

  it('should query the sharding state of a collection and of one shard', async () => {
    const state = await client.cluster.queryShardingState(collectionName);
    expect(state.collection).toEqual(collectionName);
    expect(state.shards).toHaveLength(1);
    expect(state.shards[0].replicas.length).toBeGreaterThan(0);

    const byShard = await client.cluster.queryShardingState(collectionName, { shard: state.shards[0].shard });
    expect(byShard).toEqual(state);
  });

  it('should replicate a shard and manage the replication operation', async () => {
    const nodes = await client.cluster.nodes({ collection: collectionName, output: 'verbose' });
    const source = nodes.find((node) => node.shards?.length > 0)!;
    const target = nodes.find((node) => node.name !== source.name)!;
    const shard = source.shards[0].name;

    const id = await client.cluster.replicate({
      collection: collectionName,
      shard,
      sourceNode: source.name,
      targetNode: target.name,
      replicationType: 'COPY',
    });

    const op = await client.cluster.replications.get(id, { includeHistory: true });
    expect(op?.id).toEqual(id);
    expect(op?.collection).toEqual(collectionName);
    expect(op?.shard).toEqual(shard);
    expect(op?.sourceNode).toEqual(source.name);
    expect(op?.targetNode).toEqual(target.name);
    expect(op?.type).toEqual('COPY');

    const all = await client.cluster.replications.query();
    expect(all.map((o) => o.id)).toContain(id);
    const filtered = await client.cluster.replications.query({
      collection: collectionName,
      shard,
      includeHistory: true,
    });
    expect(filtered.map((o) => o.id)).toEqual([id]);

    await client.cluster.replications.cancel(id);
    expect((await client.cluster.replications.get(id))?.scheduledForCancel).toBe(true);
    await client.cluster.replications.delete(id);
    expect((await client.cluster.replications.get(id))?.scheduledForDelete).toBe(true);
  });
});

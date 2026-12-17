/* eslint-disable @typescript-eslint/no-non-null-assertion */
import {
  GenerativeCohereConfig,
  ModuleConfig,
  MultiTenancyConfig,
  PropertyConfig,
  RQConfig,
  RerankerCohereConfig,
  VectorIndexConfigDynamic,
  VectorIndexConfigFlat,
  VectorIndexConfigHFresh,
  VectorIndexConfigHNSW,
} from '@weaviate/core/config/types';
import { WeaviateUnsupportedFeatureError } from '@weaviate/core/errors';
import weaviateV2 from '@weaviate/core/v2';
import weaviate, { Collection, TokenizerUserDict, WeaviateClass, WeaviateClient } from '@weaviate/node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { requireAtLeast } from '../../version';

describe('Testing of the collection.config namespace', () => {
  let client: WeaviateClient;

  beforeAll(async () => {
    client = await weaviate.connectToLocal();
  });

  const afters: (() => Promise<void>)[] = [];

  afterAll(() => Promise.all(afters));

  it('should be able to get the config of a collection without generics', async () => {
    const collectionName = 'TestCollectionConfigGetWithGenerics';
    afters.push(() => client.collections.delete(collectionName));
    type TestCollectionConfigGet = {
      testProp: string;
    };
    await client.collections.create<TestCollectionConfigGet>({
      name: collectionName,
      properties: [
        {
          name: 'testProp',
          dataType: 'text',
        },
      ],
      vectorizers: weaviate.configure.vectors.none(),
    });
    const collection = client.collections.get<TestCollectionConfigGet>(collectionName);
    const config = await collection.config.get();

    expect(config.name).toEqual(collectionName);
    expect(config.properties).toEqual<PropertyConfig[]>([
      {
        name: 'testProp',
        dataType: 'text',
        description: undefined,
        indexRangeFilters: false,
        indexSearchable: true,
        indexFilterable: true,
        indexInverted: false,
        vectorizerConfig: undefined,
        nestedProperties: undefined,
        tokenization: 'word',
      },
    ]);
    expect(config.generative).toBeUndefined();
    expect(config.reranker).toBeUndefined();
    expect(config.vectorizers.default.indexType).toEqual(
      await client.getWeaviateVersion().then((ver) => (ver.isAtLeast(1, 37, 5) ? 'hfresh' : 'hnsw'))
    );
    expect(config.vectorizers.default.vectorizer.name).toEqual('none');
  });

  it('should be able get the config of a collection with generics', async () => {
    const collectionName = 'TestCollectionConfigGetWithoutGenerics';
    afters.push(() => client.collections.delete(collectionName));
    type TestCollectionConfigGet = {
      testProp: string;
    };
    await client.collections.create<TestCollectionConfigGet>({
      name: collectionName,
      properties: [
        {
          name: 'testProp',
          dataType: 'text',
        },
      ],
      vectorizers: weaviate.configure.vectors.none(),
    });
    const collection = client.collections.get<TestCollectionConfigGet>(collectionName);
    const config = await collection.config.get();

    expect(config.name).toEqual(collectionName);
    expect(config.properties).toEqual<PropertyConfig[]>([
      {
        name: 'testProp',
        dataType: 'text',
        description: undefined,
        indexRangeFilters: false,
        indexSearchable: true,
        indexFilterable: true,
        indexInverted: false,
        vectorizerConfig: undefined,
        nestedProperties: undefined,
        tokenization: 'word',
      },
    ]);
    expect(config.generative).toBeUndefined();
    expect(config.reranker).toBeUndefined();
    expect(config.vectorizers.default.indexType).toEqual(
      await client.getWeaviateVersion().then((ver) => (ver.isAtLeast(1, 37, 5) ? 'hfresh' : 'hnsw'))
    );
    expect(config.vectorizers.default.vectorizer.name).toEqual('none');
  });

  requireAtLeast(1, 40, 0).it('should be able to get the config of a vectorless collection', async () => {
    const collectionName = 'TestCollectionConfigGetVectorless';
    await client.collections.create({ name: collectionName });
    try {
      const config = await client.collections.get(collectionName).config.get();
      expect(config.name).toEqual(collectionName);
      expect(config.vectorizers).toEqual({});

      const all = await client.collections.listAll();
      expect(all.map((c) => c.name)).toContain(collectionName);
    } finally {
      await client.collections.delete(collectionName);
    }
  });

  it('should be able to get a collection with named vectors', async () => {
    const collectionName = 'TestCollectionConfigGetVectors';
    afters.push(() => client.collections.delete(collectionName));
    const query = () =>
      client.collections.create({
        name: collectionName,
        properties: [
          {
            name: 'title',
            dataType: 'text',
            skipVectorization: true,
            vectorizePropertyName: false,
          },
          {
            name: 'age',
            dataType: 'int',
          },
        ],
        vectorizers: [
          weaviate.configure.vectors.text2VecContextionary({
            name: 'title',
            sourceProperties: ['title'],
          }),
          weaviate.configure.vectors.text2VecContextionary({
            name: 'age',
            sourceProperties: ['age'],
          }),
        ],
      });
    if (await client.getWeaviateVersion().then((ver) => ver.isLowerThan(1, 24, 0))) {
      await expect(query()).rejects.toThrow(WeaviateUnsupportedFeatureError);
      return;
    }
    const config = await query().then((col) => col.config.get());

    expect(config.name).toEqual(collectionName);
    expect(config.generative).toBeUndefined();
    expect(config.reranker).toBeUndefined();
    expect(config.properties[0].vectorizerConfig?.['text2vec-contextionary'].vectorizePropertyName).toEqual(
      false
    );
    expect(config.properties[0].vectorizerConfig?.['text2vec-contextionary'].skip).toEqual(true);
    expect(config.properties[1].vectorizerConfig?.['text2vec-contextionary'].vectorizePropertyName).toEqual(
      true
    );
    expect(config.properties[1].vectorizerConfig?.['text2vec-contextionary'].skip).toEqual(false);
    expect(config.vectorizers.title.indexConfig).toBeDefined();
    expect(config.vectorizers.title.indexType).toEqual(
      await client.getWeaviateVersion().then((ver) => (ver.isAtLeast(1, 37, 5) ? 'hfresh' : 'hnsw'))
    );
    expect(config.vectorizers.title.properties).toEqual(['title']);
    expect(config.vectorizers.title.vectorizer.name).toEqual('text2vec-contextionary');
  });

  it('should be able to get the config of a collection with hnsw-pq', async () => {
    const collectionName = 'TestCollectionConfigGetHNSWPlusPQ';
    afters.push(() => client.collections.delete(collectionName));
    const collection = await client.collections.create({
      name: collectionName,
      vectorizers: weaviate.configure.vectors.none({
        vectorIndexConfig: weaviate.configure.vectorIndex.hnsw({
          quantizer: weaviate.configure.vectorIndex.quantizer.pq(),
        }),
      }),
    });
    const config = await collection.config.get();

    const vectorIndexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigHNSW;
    expect(config.name).toEqual(collectionName);
    expect(config.generative).toBeUndefined();
    expect(config.reranker).toBeUndefined();
    expect(vectorIndexConfig).toBeDefined();
    expect(vectorIndexConfig.quantizer).toBeDefined();
    expect(vectorIndexConfig.quantizer?.type).toEqual('pq');
    expect(config.vectorizers.default.indexType).toEqual('hnsw');
    expect(config.vectorizers.default.properties).toBeUndefined();
    expect(config.vectorizers.default.vectorizer.name).toEqual('none');
  });

  requireAtLeast(1, 32, 0).it('should be able to get the config of a collection with hnsw-rq', async () => {
    const collectionName = 'TestCollectionConfigGetHNSWPlusRQ';
    afters.push(() => client.collections.delete(collectionName));
    const collection = await client.collections.create({
      name: collectionName,
      vectorizers: weaviate.configure.vectorizer.none({
        vectorIndexConfig: weaviate.configure.vectorIndex.hnsw({
          quantizer: weaviate.configure.vectorIndex.quantizer.rq(),
        }),
      }),
    });
    const config = await collection.config.get();

    const vectorIndexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigHNSW;
    expect(config.name).toEqual(collectionName);
    expect(config.generative).toBeUndefined();
    expect(config.reranker).toBeUndefined();
    expect(vectorIndexConfig).toBeDefined();
    expect(vectorIndexConfig.quantizer).toBeDefined();
    expect(vectorIndexConfig.quantizer?.type).toEqual('rq');
    expect(config.vectorizers.default.indexType).toEqual('hnsw');
    expect(config.vectorizers.default.properties).toBeUndefined();
    expect(config.vectorizers.default.vectorizer.name).toEqual('none');
  });

  requireAtLeast(1, 36, 0).it('should reconfigure dynamic index', async () => {
    const asyncIndexing = await weaviate.connectToLocal({ port: 8078, grpcPort: 50049 }); // need async indexing for dynamic vectorizer
    const collectionName = 'TestCollectionConfigReconfigureDynamic';
    await asyncIndexing.collections.delete(collectionName);
    const collection = await asyncIndexing.collections.create({
      name: collectionName,
      vectorizers: weaviate.configure.vectorizer.none({
        vectorIndexConfig: weaviate.configure.vectorIndex.dynamic({
          distanceMetric: 'dot',
          threshold: 1,
          flat: {
            distanceMetric: 'dot',
            vectorCacheMaxObjects: 2,
            quantizer: weaviate.configure.vectorIndex.quantizer.bq(),
          },
          hnsw: {
            dynamicEfMin: 1,
            dynamicEfMax: 2,
            dynamicEfFactor: 3,
          },
        }),
      }),
    });

    await asyncIndexing.collections.use(collectionName).config.update({
      vectorizers: weaviate.reconfigure.vectorizer.update({
        vectorIndexConfig: weaviate.reconfigure.vectorIndex.dynamic({
          threshold: 10,
          hnsw: {
            dynamicEfMin: 4,
            dynamicEfMax: 5,
            dynamicEfFactor: 6,
          },
        }),
      }),
    });

    const config = await collection.config.get();

    const vectorIndexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigDynamic;
    expect(vectorIndexConfig).toBeDefined();
    expect(vectorIndexConfig.threshold).toEqual(10);
    expect(config.vectorizers.default.indexType).toEqual('dynamic');
    expect(config.vectorizers.default.vectorizer.name).toEqual('none');

    expect(vectorIndexConfig.flat).toBeDefined();
    expect(vectorIndexConfig.flat.distance).toEqual('dot');
    expect(vectorIndexConfig.flat.vectorCacheMaxObjects).toEqual(2);
    expect(vectorIndexConfig.flat.quantizer).toBeDefined();
    expect(vectorIndexConfig.flat.quantizer?.type).toEqual('bq');

    expect(vectorIndexConfig.hnsw).toBeDefined();
    expect(vectorIndexConfig.hnsw.dynamicEfMin).toEqual(4);
    expect(vectorIndexConfig.hnsw.dynamicEfMax).toEqual(5);
    expect(vectorIndexConfig.hnsw.dynamicEfFactor).toEqual(6);
  });

  requireAtLeast(1, 36, 0).it('should create a collection with hfresh index', async () => {
    const collectionName = 'TestCollectionConfigGetHFresh';
    await client.collections.delete(collectionName);
    afters.push(() => client.collections.delete(collectionName));
    const collection = await client.collections.create({
      name: collectionName,
      vectorizers: weaviate.configure.vectorizer.none({
        vectorIndexConfig: weaviate.configure.vectorIndex.hfresh(),
      }),
    });
    const config = await collection.config.get();

    const vectorIndexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigHFresh;
    expect(config.name).toEqual(collectionName);
    expect(config.generative).toBeUndefined();
    expect(config.reranker).toBeUndefined();
    expect(vectorIndexConfig).toBeDefined();
    expect(vectorIndexConfig.quantizer).toBeDefined();
    expect(vectorIndexConfig.quantizer?.type).toEqual('rq');
    expect(config.vectorizers.default.indexType).toEqual('hfresh');
    expect(config.vectorizers.default.properties).toBeUndefined();
    expect(config.vectorizers.default.vectorizer.name).toEqual('none');
  });

  it('should be able to get the config of a collection with hnsw-bq', async () => {
    const collectionName = 'TestCollectionConfigGetHNSWPlusBQ';
    const query = () =>
      client.collections.create({
        name: collectionName,
        vectorizers: weaviate.configure.vectors.none({
          vectorIndexConfig: weaviate.configure.vectorIndex.hnsw({
            quantizer: weaviate.configure.vectorIndex.quantizer.bq(),
          }),
        }),
      });
    if (await client.getWeaviateVersion().then((ver) => ver.isLowerThan(1, 24, 0))) {
      await expect(query()).rejects.toThrow(WeaviateUnsupportedFeatureError);
      return;
    }
    const config = await query().then((col) => col.config.get());

    const vectorIndexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigHNSW;
    expect(config.name).toEqual(collectionName);
    expect(config.generative).toBeUndefined();
    expect(config.reranker).toBeUndefined();
    expect(vectorIndexConfig).toBeDefined();
    expect(vectorIndexConfig.quantizer).toBeDefined();
    expect(vectorIndexConfig.quantizer?.type).toEqual('bq');
    expect(config.vectorizers.default.indexType).toEqual('hnsw');
    expect(config.vectorizers.default.properties).toBeUndefined();
    expect(config.vectorizers.default.vectorizer.name).toEqual('none');
  });

  requireAtLeast(1, 26, 0).it('should be able to get the config of a collection with hnsw-sq', async () => {
    const collectionName = 'TestCollectionConfigGetHNSWPlusSQ';
    afters.push(() => client.collections.delete(collectionName));
    const collection = await client.collections.create({
      name: collectionName,
      vectorizers: weaviate.configure.vectors.none({
        vectorIndexConfig: weaviate.configure.vectorIndex.hnsw({
          quantizer: weaviate.configure.vectorIndex.quantizer.sq(),
        }),
      }),
    });
    const config = await collection.config.get();

    const vectorIndexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigHNSW;
    expect(config.name).toEqual(collectionName);
    expect(config.generative).toBeUndefined();
    expect(config.reranker).toBeUndefined();
    expect(vectorIndexConfig).toBeDefined();
    expect(vectorIndexConfig.quantizer).toBeDefined();
    expect(vectorIndexConfig.quantizer?.type).toEqual('sq');
    expect(config.vectorizers.default.indexType).toEqual('hnsw');
    expect(config.vectorizers.default.properties).toBeUndefined();
    expect(config.vectorizers.default.vectorizer.name).toEqual('none');
  });

  requireAtLeast(1, 41, 0).describe('quantizer rescoreFactor', () => {
    it.each([
      {
        name: 'pq',
        create: weaviate.configure.vectorIndex.quantizer.pq,
        update: weaviate.reconfigure.vectorIndex.quantizer.pq,
      },
      {
        name: 'bq',
        create: weaviate.configure.vectorIndex.quantizer.bq,
        update: weaviate.reconfigure.vectorIndex.quantizer.bq,
      },
      {
        name: 'sq',
        create: weaviate.configure.vectorIndex.quantizer.sq,
        update: weaviate.reconfigure.vectorIndex.quantizer.sq,
      },
      {
        name: 'rq',
        create: weaviate.configure.vectorIndex.quantizer.rq,
        update: weaviate.reconfigure.vectorIndex.quantizer.rq,
      },
    ])('should set and update rescoreFactor on an HNSW $name quantizer', async ({ name, create, update }) => {
      const collectionName = `TestCollectionConfigRescoreFactor${name.toUpperCase()}`;
      await client.collections.delete(collectionName);
      afters.push(() => client.collections.delete(collectionName));
      const collection = await client.collections.create({
        name: collectionName,
        vectorizers: weaviate.configure.vectors.none({
          vectorIndexConfig: weaviate.configure.vectorIndex.hnsw({
            quantizer: create({ rescoreLimit: 30, rescoreFactor: 2.5 }),
          }),
        }),
      });

      let quantizer = await collection.config
        .get()
        .then((config) => (config.vectorizers.default.indexConfig as VectorIndexConfigHNSW).quantizer);
      expect(quantizer?.type).toEqual(name);
      expect(quantizer?.rescoreLimit).toEqual(30);
      expect(quantizer?.rescoreFactor).toEqual(2.5);

      await collection.config.update({
        vectorizers: weaviate.reconfigure.vectors.update({
          vectorIndexConfig: weaviate.reconfigure.vectorIndex.hnsw({
            quantizer: update({ rescoreFactor: 4 }),
          }),
        }),
      });

      quantizer = await collection.config
        .get()
        .then((config) => (config.vectorizers.default.indexConfig as VectorIndexConfigHNSW).quantizer);
      expect(quantizer?.rescoreLimit).toEqual(30);
      expect(quantizer?.rescoreFactor).toEqual(4);
    });

    it('should set and update rescoreFactor on a flat rq quantizer', async () => {
      const collectionName = 'TestCollectionConfigRescoreFactorFlatRQ';
      await client.collections.delete(collectionName);
      afters.push(() => client.collections.delete(collectionName));
      const collection = await client.collections.create({
        name: collectionName,
        vectorizers: weaviate.configure.vectors.none({
          vectorIndexConfig: weaviate.configure.vectorIndex.flat({
            quantizer: weaviate.configure.vectorIndex.quantizer.rq({ rescoreFactor: 2.5 }),
          }),
        }),
      });

      let quantizer = await collection.config
        .get()
        .then((config) => (config.vectorizers.default.indexConfig as VectorIndexConfigFlat).quantizer);
      expect(quantizer?.type).toEqual('rq');
      expect(quantizer?.rescoreFactor).toEqual(2.5);

      await collection.config.update({
        vectorizers: weaviate.reconfigure.vectors.update({
          vectorIndexConfig: weaviate.reconfigure.vectorIndex.flat({
            quantizer: weaviate.reconfigure.vectorIndex.quantizer.rq({ rescoreFactor: 4 }),
          }),
        }),
      });

      quantizer = await collection.config
        .get()
        .then((config) => (config.vectorizers.default.indexConfig as VectorIndexConfigFlat).quantizer);
      expect(quantizer?.type).toEqual('rq');
      expect(quantizer?.rescoreFactor).toEqual(4);
    });
  });

  it('should be able to get the config of a collection with flat-bq', async () => {
    const collectionName = 'TestCollectionConfigGetFlatPlusBQ';
    afters.push(() => client.collections.delete(collectionName));
    const collection = await client.collections.create({
      name: collectionName,
      vectorizers: weaviate.configure.vectors.none({
        vectorIndexConfig: weaviate.configure.vectorIndex.flat({
          quantizer: weaviate.configure.vectorIndex.quantizer.bq(),
        }),
      }),
    });
    const config = await collection.config.get();

    const vectorIndexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigHNSW;
    expect(config.name).toEqual(collectionName);
    expect(config.generative).toBeUndefined();
    expect(config.reranker).toBeUndefined();
    expect(vectorIndexConfig).toBeDefined();
    expect(vectorIndexConfig.quantizer).toBeDefined();
    expect(vectorIndexConfig.quantizer?.type).toEqual('bq');
    expect(config.vectorizers.default.indexType).toEqual('flat');
    expect(config.vectorizers.default.properties).toBeUndefined();
    expect(config.vectorizers.default.vectorizer.name).toEqual('none');
  });

  it('should be able to get the config of a single-vector collection with dynamic hnsw-pq & flat-bq', async () => {
    const asyncIndexing = await weaviate.connectToLocal({ port: 8078, grpcPort: 50049 }); // need async indexing for dynamic vectorizer
    const collectionName = 'TestSVCollectionConfigGetDynamicPlusBQ';
    await asyncIndexing.collections.delete(collectionName);
    const query = () =>
      asyncIndexing.collections.create({
        name: collectionName,
        vectorizers: weaviate.configure.vectors.none({
          vectorIndexConfig: weaviate.configure.vectorIndex.dynamic({
            hnsw: weaviate.configure.vectorIndex.hnsw({
              quantizer: weaviate.configure.vectorIndex.quantizer.pq(),
            }),
            flat: weaviate.configure.vectorIndex.flat({
              quantizer: weaviate.configure.vectorIndex.quantizer.bq(),
            }),
          }),
        }),
      });
    if (await client.getWeaviateVersion().then((ver) => ver.isLowerThan(1, 25, 0))) {
      await expect(query()).rejects.toThrow(WeaviateUnsupportedFeatureError);
      return;
    }
    const config = await query().then((collection) => collection.config.get());

    const vectorIndexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigDynamic;
    expect(config.name).toEqual(collectionName);
    expect(config.generative).toBeUndefined();
    expect(config.reranker).toBeUndefined();
    expect(vectorIndexConfig).toBeDefined();
    expect((vectorIndexConfig as any).quantizer).toBeUndefined();
    expect(vectorIndexConfig.hnsw).toBeDefined();
    expect(vectorIndexConfig.hnsw.quantizer).toBeDefined();
    expect(vectorIndexConfig.hnsw.quantizer?.type).toEqual('pq');
    expect(vectorIndexConfig.flat).toBeDefined();
    expect(vectorIndexConfig.flat.quantizer).toBeDefined();
    expect(vectorIndexConfig.flat.quantizer?.type).toEqual('bq');
    expect(config.vectorizers.default.indexType).toEqual('dynamic');
    expect(config.vectorizers.default.properties).toBeUndefined();
    expect(config.vectorizers.default.vectorizer.name).toEqual('none');
  });

  requireAtLeast(1, 35, 0).it(
    'should be able to get the config of a single-vector collection with dynamic hnsw-rq & flat-rq',
    async () => {
      const asyncIndexing = await weaviate.connectToLocal({ port: 8078, grpcPort: 50049 }); // need async indexing for dynamic vectorizer
      const collectionName = 'TestCollectionConfigDynamicWithRQ';
      await asyncIndexing.collections.delete(collectionName);
      const query = () =>
        asyncIndexing.collections.create({
          name: collectionName,
          vectorizers: weaviate.configure.vectors.none({
            vectorIndexConfig: weaviate.configure.vectorIndex.dynamic({
              hnsw: weaviate.configure.vectorIndex.hnsw({
                quantizer: weaviate.configure.vectorIndex.quantizer.rq(),
              }),
              flat: weaviate.configure.vectorIndex.flat({
                quantizer: weaviate.configure.vectorIndex.quantizer.rq(),
              }),
            }),
          }),
        });
      const config = await query().then((collection) => collection.config.get());

      const vectorIndexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigDynamic;
      expect(config.name).toEqual(collectionName);
      expect(config.generative).toBeUndefined();
      expect(config.reranker).toBeUndefined();
      expect(vectorIndexConfig).toBeDefined();
      expect((vectorIndexConfig as any).quantizer).toBeUndefined();
      expect(vectorIndexConfig.hnsw).toBeDefined();
      expect(vectorIndexConfig.hnsw.quantizer).toBeDefined();
      expect(vectorIndexConfig.hnsw.quantizer?.type).toEqual('rq');
      expect(vectorIndexConfig.flat).toBeDefined();
      expect(vectorIndexConfig.flat.quantizer).toBeDefined();
      expect(vectorIndexConfig.flat.quantizer?.type).toEqual('rq');
      expect(config.vectorizers.default.indexType).toEqual('dynamic');
      expect(config.vectorizers.default.properties).toBeUndefined();
      expect(config.vectorizers.default.vectorizer.name).toEqual('none');
    }
  );

  it('should be able to get the config of a multi-vector collection with dynamic hnsw-pq & flat-bq', async () => {
    const asyncIndexing = await weaviate.connectToLocal({ port: 8078, grpcPort: 50049 }); // need async indexing for dynamic vectorizer
    const collectionName = 'TestMVCollectionConfigGetDynamicPlusBQ';
    await asyncIndexing.collections.delete(collectionName);
    const query = () =>
      asyncIndexing.collections.create({
        name: collectionName,
        vectorizers: weaviate.configure.vectors.none({
          vectorIndexConfig: weaviate.configure.vectorIndex.dynamic({
            hnsw: weaviate.configure.vectorIndex.hnsw({
              quantizer: weaviate.configure.vectorIndex.quantizer.pq(),
            }),
            flat: weaviate.configure.vectorIndex.flat({
              quantizer: weaviate.configure.vectorIndex.quantizer.bq(),
            }),
          }),
        }),
      });
    if (await client.getWeaviateVersion().then((ver) => ver.isLowerThan(1, 25, 0))) {
      await expect(query()).rejects.toThrow(WeaviateUnsupportedFeatureError);
      return;
    }
    const config = await query().then((collection) => collection.config.get());

    const vectorIndexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigDynamic;
    expect(config.name).toEqual(collectionName);
    expect(config.generative).toBeUndefined();
    expect(config.reranker).toBeUndefined();
    expect(vectorIndexConfig).toBeDefined();
    expect((vectorIndexConfig as any).quantizer).toBeUndefined();
    expect(vectorIndexConfig.hnsw).toBeDefined();
    expect(vectorIndexConfig.hnsw.quantizer).toBeDefined();
    expect(vectorIndexConfig.hnsw.quantizer?.type).toEqual('pq');
    expect(vectorIndexConfig.flat).toBeDefined();
    expect(vectorIndexConfig.flat.quantizer).toBeDefined();
    expect(vectorIndexConfig.flat.quantizer?.type).toEqual('bq');
    expect(config.vectorizers.default.indexType).toEqual('dynamic');
    expect(config.vectorizers.default.properties).toBeUndefined();
    expect(config.vectorizers.default.vectorizer.name).toEqual('none');
  });

  it('should be able to add a property to a collection', async () => {
    const collectionName = 'TestCollectionConfigAddProperty';
    afters.push(() => client.collections.delete(collectionName));
    const collection = await client.collections.create({
      name: collectionName,
      vectorizers: weaviate.configure.vectors.none(),
    });
    const config = await collection.config
      .addProperty({
        name: 'testProp',
        dataType: 'text',
      })
      .then(() => collection.config.get());
    expect(config.properties).toEqual<PropertyConfig[]>([
      {
        name: 'testProp',
        dataType: 'text',
        description: undefined,
        indexRangeFilters: false,
        indexSearchable: true,
        indexFilterable: true,
        indexInverted: false,
        vectorizerConfig: undefined,
        nestedProperties: undefined,
        tokenization: 'word',
      },
    ]);
  });

  it('should be able to add a reference to a collection', async () => {
    const collectionName = 'TestCollectionConfigAddReference' as const;
    afters.push(() => client.collections.delete(collectionName));
    const collection = await client.collections.create({
      name: collectionName,
      vectorizers: weaviate.configure.vectors.none(),
    });
    const config = await collection.config
      .addReference({
        name: 'testProp',
        targetCollection: collection.name,
      })
      .then(() => collection.config.get());
    expect(config.references).toEqual([
      {
        name: 'testProp',
        targetCollections: [collectionName],
        description: undefined,
      },
    ]);
  });

  requireAtLeast(1, 31, 0).describe('Mutable named vectors', () => {
    it('should be able to add named vectors to a collection', async () => {
      const collectionName = 'TestCollectionConfigAddVector' as const;
      afters.push(() => client.collections.delete(collectionName));
      const collection = await client.collections.create({
        name: collectionName,
        vectorizers: weaviate.configure.vectors.none(),
      });
      // Add a single named vector
      await collection.config.addVector(weaviate.configure.vectors.none({ name: 'vector-a' }));

      // Add several named vectors
      await collection.config.addVector([
        weaviate.configure.vectors.none({ name: 'vector-b' }),
        weaviate.configure.vectors.none({ name: 'vector-c' }),
      ]);

      // Trying to update 'default' vector -- should be omitted from request.
      await collection.config.addVector(
        weaviate.configure.vectors.none({
          name: 'default',
          vectorIndexConfig: weaviate.configure.vectorIndex.flat(),
        })
      );

      const config = await collection.config.get();
      expect(config.vectorizers).toHaveProperty('vector-a');
      expect(config.vectorizers).toHaveProperty('vector-b');
      expect(config.vectorizers).toHaveProperty('vector-c');

      expect(config.vectorizers.default).toHaveProperty(
        'indexType',
        await client.getWeaviateVersion().then((ver) => (ver.isAtLeast(1, 37, 5) ? 'hfresh' : 'hnsw'))
      );
    });
  });

  it('should get the shards of a sharded collection', async () => {
    const shards = await client.collections
      .create({
        name: 'TestCollectionConfigGetShards',
        sharding: {
          desiredCount: 2,
        },
      })
      .then((collection) => collection.config.getShards());

    expect(shards.length).toEqual(2);
    expect(shards[0].name).toBeDefined();
    expect(shards[0].status).toEqual('READY');
    expect(shards[0].vectorQueueSize).toEqual(0);
    expect(shards[1].name).toBeDefined();
    expect(shards[1].status).toEqual('READY');
    expect(shards[1].vectorQueueSize).toEqual(0);
  });

  it('should update all the shard statuses of a sharded collection', async () => {
    const shards = await client.collections
      .create({
        name: 'TestCollectionConfigUpdateAllShardStatuses',
        sharding: {
          desiredCount: 2,
        },
      })
      .then((collection) => collection.config.updateShards('READONLY'));

    expect(shards.length).toEqual(2);
    expect(shards[0].name).toBeDefined();
    expect(shards[0].status).toEqual('READONLY');
    expect(shards[0].vectorQueueSize).toEqual(0);
    expect(shards[1].name).toBeDefined();
    expect(shards[1].status).toEqual('READONLY');
    expect(shards[1].vectorQueueSize).toEqual(0);
  });

  it('should update all the shard statuses of a sharded collection', async () => {
    const { shards, shard } = await client.collections
      .create({
        name: 'TestCollectionConfigUpdateOneShardStatus',
        sharding: {
          desiredCount: 2,
        },
      })
      .then(async (collection) => {
        return { collection, shard: await collection.config.getShards().then((shards) => shards[0].name) };
      })
      .then(async ({ collection, shard }) => {
        return { shard, shards: await collection.config.updateShards('READONLY', shard) };
      });

    expect(shards.length).toEqual(2);
    const updated = shards.find((s) => s.name === shard);
    const notUpdated = shards.find((s) => s.name !== shard);
    expect(updated?.status).toEqual('READONLY');
    expect(notUpdated?.status).toEqual('READY');
  });

  it('should be able update the config of a collection', async () => {
    const collectionName = 'TestCollectionConfigUpdate';
    afters.push(() => client.collections.delete(collectionName));
    const collection = await client.collections.create({
      name: collectionName,
      properties: [
        {
          name: 'testProp',
          dataType: 'text',
        },
        {
          name: 'testProp2',
          dataType: 'text',
        },
      ],
      // Explicitly use hnsw to allow reconfiguration with hnsw options
      vectorizers: weaviate.configure.vectors.none({
        vectorIndexConfig: weaviate.configure.vectorIndex.hnsw(),
      }),
    });
    const supportsUpdatingPropertyDescriptions = await client
      .getWeaviateVersion()
      .then((ver) => ver.isAtLeast(1, 27, 0));
    const config = await collection.config
      .update({
        propertyDescriptions: supportsUpdatingPropertyDescriptions
          ? {
              testProp: 'This is a test property',
            }
          : undefined,
        vectorizers: weaviate.reconfigure.vectors.update({
          vectorIndexConfig: weaviate.reconfigure.vectorIndex.hnsw({
            quantizer: weaviate.reconfigure.vectorIndex.quantizer.pq(),
            ef: 4,
          }),
        }),
      })
      .then(() => collection.config.get());

    expect(config.name).toEqual(collectionName);
    expect(config.properties).toEqual<PropertyConfig[]>([
      {
        name: 'testProp',
        dataType: 'text',
        description: supportsUpdatingPropertyDescriptions ? 'This is a test property' : undefined,
        indexRangeFilters: false,
        indexSearchable: true,
        indexFilterable: true,
        indexInverted: false,
        vectorizerConfig: undefined,
        nestedProperties: undefined,
        tokenization: 'word',
      },
      {
        name: 'testProp2',
        dataType: 'text',
        description: undefined,
        indexRangeFilters: false,
        indexSearchable: true,
        indexFilterable: true,
        indexInverted: false,
        vectorizerConfig: undefined,
        nestedProperties: undefined,
        tokenization: 'word',
      },
    ]);
    expect(config.generative).toBeUndefined();
    expect(config.reranker).toBeUndefined();
    expect(config.vectorizers.default.indexConfig).toEqual<VectorIndexConfigHNSW>({
      skip: false,
      cleanupIntervalSeconds: 300,
      maxConnections: (await client.getWeaviateVersion().then((ver) => ver.isLowerThan(1, 26, 0))) ? 64 : 32,
      efConstruction: 128,
      ef: 4,
      dynamicEfMin: 100,
      dynamicEfMax: 500,
      dynamicEfFactor: 8,
      vectorCacheMaxObjects: 1000000000000,
      filterStrategy: (await client.getWeaviateVersion().then((ver) => ver.isLowerThan(1, 34, 0)))
        ? 'sweeping'
        : 'acorn',
      flatSearchCutoff: 40000,
      distance: 'cosine',
      multiVector: undefined,
      quantizer: {
        bitCompression: false,
        segments: 0,
        centroids: 256,
        trainingLimit: 100000,
        encoder: {
          type: 'kmeans',
          distribution: 'log-normal',
        },
        rescoreLimit: (await client.getWeaviateVersion().then((ver) => ver.isLowerThan(1, 41, 0)))
          ? undefined
          : -1,
        rescoreFactor: (await client.getWeaviateVersion().then((ver) => ver.isLowerThan(1, 41, 0)))
          ? undefined
          : -1,
        type: 'pq',
      },
      type: 'hnsw',
    });
    expect(config.vectorizers.default.indexType).toEqual('hnsw');
    expect(config.vectorizers.default.vectorizer.name).toEqual('none');
  });

  it('should be able to create and get a collection with multi-tenancy enabled', async () => {
    const collectionName = 'TestCollectionConfigCreateGetMultiTenancy';
    afters.push(() => client.collections.delete(collectionName));
    const collection = await client.collections.create({
      name: collectionName,
      multiTenancy: weaviate.configure.multiTenancy({
        autoTenantActivation: true,
        autoTenantCreation: true,
      }),
    });
    const config = await collection.config.get();

    expect(config.name).toEqual(collectionName);
    expect(config.multiTenancy.autoTenantActivation).toEqual(
      await client.getWeaviateVersion().then((ver) => !ver.isLowerThan(1, 25, 2))
    );
    expect(config.multiTenancy.autoTenantCreation).toEqual(
      await client.getWeaviateVersion().then((ver) => !ver.isLowerThan(1, 25, 0))
    );
    expect(config.multiTenancy.enabled).toEqual(true);
  });

  it('should be able to create and update a collection with multi-tenancy enabled', async () => {
    const collectionName = 'TestCollectionConfigCreateUpdateMultiTenancy';
    afters.push(() => client.collections.delete(collectionName));
    const collection = await client.collections.create({
      name: collectionName,
      multiTenancy: weaviate.configure.multiTenancy(),
    });
    let config = await collection.config.get();
    expect(config.multiTenancy).toEqual<MultiTenancyConfig>({
      enabled: true,
      autoTenantActivation: false,
      autoTenantCreation: false,
    });

    await collection.config.update({
      multiTenancy: weaviate.reconfigure.multiTenancy({
        autoTenantActivation: true,
        autoTenantCreation: true,
      }),
    });
    config = await collection.config.get();

    expect(config.name).toEqual(collectionName);
    expect(config.multiTenancy.autoTenantActivation).toEqual(
      await client.getWeaviateVersion().then((ver) => !ver.isLowerThan(1, 25, 2))
    );
    expect(config.multiTenancy.autoTenantCreation).toEqual(
      await client.getWeaviateVersion().then((ver) => !ver.isLowerThan(1, 25, 0))
    );
    expect(config.multiTenancy.enabled).toEqual(true);
  });

  it('should be able update the config of a collection with legacy vectors', async () => {
    const clientV2 = weaviateV2.client({
      host: 'http://localhost:8080',
    });
    const collectionName = 'TestCollectionConfigUpdateLegacyVectors';
    await clientV2.schema
      .classCreator()
      .withClass({
        class: collectionName,
        vectorizer: 'none',
        // Explicitly use hnsw to allow reconfiguration with hnsw options
        vectorIndexType: 'hnsw',
      })
      .do();
    const collection = client.collections.use(collectionName);
    const config = await collection.config
      .update({
        vectorizers: weaviate.reconfigure.vectors.update({
          vectorIndexConfig: weaviate.reconfigure.vectorIndex.hnsw({
            quantizer: weaviate.reconfigure.vectorIndex.quantizer.pq(),
            ef: 4,
          }),
        }),
      })
      .then(() => collection.config.get());

    expect(config.name).toEqual(collectionName);
    expect(config.generative).toBeUndefined();
    expect(config.reranker).toBeUndefined();
    expect(config.vectorizers.default.indexConfig).toEqual<VectorIndexConfigHNSW>({
      skip: false,
      cleanupIntervalSeconds: 300,
      maxConnections: (await client.getWeaviateVersion().then((ver) => ver.isLowerThan(1, 26, 0))) ? 64 : 32,
      efConstruction: 128,
      ef: 4,
      dynamicEfMin: 100,
      dynamicEfMax: 500,
      dynamicEfFactor: 8,
      vectorCacheMaxObjects: 1000000000000,
      filterStrategy: (await client.getWeaviateVersion().then((ver) => ver.isLowerThan(1, 34, 0)))
        ? 'sweeping'
        : 'acorn',
      flatSearchCutoff: 40000,
      distance: 'cosine',
      multiVector: undefined,
      type: 'hnsw',
      quantizer: {
        bitCompression: false,
        segments: 0,
        centroids: 256,
        trainingLimit: 100000,
        encoder: {
          type: 'kmeans',
          distribution: 'log-normal',
        },
        rescoreLimit: (await client.getWeaviateVersion().then((ver) => ver.isLowerThan(1, 41, 0)))
          ? undefined
          : -1,
        rescoreFactor: (await client.getWeaviateVersion().then((ver) => ver.isLowerThan(1, 41, 0)))
          ? undefined
          : -1,
        type: 'pq',
      },
    });
    expect(config.vectorizers.default.indexType).toEqual('hnsw');
    expect(config.vectorizers.default.vectorizer.name).toEqual('none');
  });

  it('should be able to update the generative & reranker configs of a collection', async () => {
    if ((await client.getWeaviateVersion()).isLowerThan(1, 25, 0)) {
      console.warn('Skipping test because Weaviate version is lower than 1.25.0');
      return;
    }
    const collectionName = 'TestCollectionConfigUpdateGenerative';
    const collection = client.collections.use(collectionName);
    await client.collections.create({
      name: collectionName,
      vectorizers: weaviate.configure.vectors.none(),
    });
    let config = await collection.config.get();
    expect(config.generative).toBeUndefined();

    await collection.config.update({
      generative: weaviate.reconfigure.generative.cohere({
        model: 'model',
      }),
    });

    config = await collection.config.get();
    expect(config.generative).toEqual<ModuleConfig<'generative-cohere', GenerativeCohereConfig>>({
      name: 'generative-cohere',
      config: {
        model: 'model',
      },
    });

    await collection.config.update({
      reranker: weaviate.reconfigure.reranker.cohere({
        model: 'model',
      }),
    });

    config = await collection.config.get();
    expect(config.generative).toEqual<ModuleConfig<'generative-cohere', GenerativeCohereConfig>>({
      name: 'generative-cohere',
      config: {
        model: 'model',
      },
    });
    expect(config.reranker).toEqual<ModuleConfig<'reranker-cohere', RerankerCohereConfig>>({
      name: 'reranker-cohere',
      config: {
        model: 'model',
      },
    });
  });

  requireAtLeast(1, 31, 0).it(
    'should be able to create and get a multi-vector collection with encoding',
    async () => {
      const collectionName = 'TestCollectionConfigCreateWithMuveraEncoding';
      afters.push(() => client.collections.delete(collectionName));
      const collection = await client.collections.create({
        name: collectionName,
        vectorizers: weaviate.configure.vectorizer.none({
          vectorIndexConfig: weaviate.configure.vectorIndex.hnsw({
            multiVector: weaviate.configure.vectorIndex.multiVector.multiVector({
              aggregation: 'maxSim',
              encoding: weaviate.configure.vectorIndex.multiVector.encoding.muvera(),
            }),
          }),
        }),
      });
      const config = await collection.config.get();
      expect(config.name).toEqual(collectionName);

      const indexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigHNSW;
      expect(indexConfig.multiVector).toBeDefined();
      expect(indexConfig.multiVector?.aggregation).toEqual('maxSim');
      expect(indexConfig.multiVector?.encoding).toBeDefined();
    }
  );

  requireAtLeast(1, 40, 6).it(
    'should be able to create and get an HFresh multi-vector collection with encoding',
    async () => {
      const collectionName = 'TestCollectionConfigCreateHFreshWithMuveraEncoding';
      afters.push(() => client.collections.delete(collectionName));
      const collection = await client.collections.create({
        name: collectionName,
        vectorizers: weaviate.configure.vectorizer.none({
          vectorIndexConfig: weaviate.configure.vectorIndex.hfresh({
            multiVector: weaviate.configure.vectorIndex.multiVector.multiVector({
              encoding: weaviate.configure.vectorIndex.multiVector.encoding.muvera(),
            }),
          }),
        }),
      });
      const config = await collection.config.get();
      expect(config.name).toEqual(collectionName);
      expect(config.vectorizers.default.indexType).toEqual('hfresh');

      const indexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigHFresh;
      expect(indexConfig.multiVector).toBeDefined();
      expect(indexConfig.multiVector?.encoding?.type).toEqual('muvera');
      expect(indexConfig.quantizer?.type).toEqual('rq');
    }
  );

  requireAtLeast(1, 31, 0).it(
    'should be able to create and get a multi-vector collection without encoding',
    async () => {
      const collectionName = 'TestCollectionConfigCreateWithoutMuveraEncoding';
      afters.push(() => client.collections.delete(collectionName));
      const collection = await client.collections.create({
        name: collectionName,
        vectorizers: weaviate.configure.vectorizer.none({
          vectorIndexConfig: weaviate.configure.vectorIndex.hnsw({
            multiVector: weaviate.configure.vectorIndex.multiVector.multiVector(),
          }),
        }),
      });
      const config = await collection.config.get();
      expect(config.name).toEqual(collectionName);

      const indexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigHNSW;
      expect(indexConfig.multiVector).toBeDefined();
      expect(indexConfig.multiVector?.aggregation).toEqual('maxSim');
      expect(indexConfig.multiVector?.encoding).toBeUndefined();
    }
  );

  requireAtLeast(1, 32, 4).describe('uncompressed quantizer', () => {
    it('should be able to create a collection with an uncompressed quantizer', async () => {
      const collectionName = 'TestCollectionUncompressedVector';
      afters.push(() => client.collections.delete(collectionName));
      const collection = await client.collections.create({
        name: collectionName,
        vectorizers: weaviate.configure.vectors.selfProvided({
          quantizer: weaviate.configure.vectorIndex.quantizer.none(),
        }),
      });
      await collection.config
        .get()
        .then((config) =>
          expect((config.vectorizers.default.indexConfig as VectorIndexConfigHNSW).quantizer).toBeUndefined()
        );
      await fetch(`http://localhost:8080/v1/schema/${collectionName}`)
        .then((res) => res.json() as WeaviateClass)
        .then((schema) =>
          expect(schema.vectorConfig?.default.vectorIndexConfig?.skipDefaultQuantization).toBe(true)
        );
    });

    it('should be able to create a collection with uncompressed named vector', async () => {
      const collectionName = 'TestCollectionUncompressedVectorNamed';
      afters.push(() => client.collections.delete(collectionName));
      const collection = await client.collections.create({
        name: collectionName,
        vectorizers: weaviate.configure.vectors.selfProvided({
          name: 'custom',
          quantizer: weaviate.configure.vectorIndex.quantizer.none(),
        }),
      });
      await collection.config
        .get()
        .then((config) =>
          expect((config.vectorizers.custom.indexConfig as VectorIndexConfigHNSW).quantizer).toBeUndefined()
        );
      await fetch(`http://localhost:8080/v1/schema/${collectionName}`)
        .then((res) => res.json() as WeaviateClass)
        .then((schema) =>
          expect(schema.vectorConfig?.custom.vectorIndexConfig?.skipDefaultQuantization).toBe(true)
        );
    });
  });

  requireAtLeast(1, 32, 0).it(
    'should be able to create a collection with RQ quantizer bits=8 option',
    async () => {
      const collectionName = 'TestCollectionRQQuantizer8Bits';
      afters.push(() => client.collections.delete(collectionName));
      const collection = await client.collections.create({
        name: collectionName,
        vectorizers: weaviate.configure.vectors.selfProvided({
          quantizer: weaviate.configure.vectorIndex.quantizer.rq({ bits: 8, rescoreLimit: 10 }),
        }),
      });
      await collection.config.get().then((config) => {
        const indexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigHNSW;
        expect(indexConfig.quantizer).toBeDefined();
        expect(indexConfig.quantizer?.type).toEqual('rq');
        expect((indexConfig.quantizer as RQConfig).bits).toEqual(8);
        expect((indexConfig.quantizer as RQConfig).rescoreLimit).toEqual(10);
      });
    }
  );

  requireAtLeast(1, 33, 0).it(
    'should be able to create a collection with RQ quantizer bits=1 option',
    async () => {
      const collectionName = 'TestCollectionRQQuantizer1Bits';
      afters.push(() => client.collections.delete(collectionName));
      const collection = await client.collections.create({
        name: collectionName,
        vectorizers: weaviate.configure.vectors.selfProvided({
          quantizer: weaviate.configure.vectorIndex.quantizer.rq({ bits: 1, rescoreLimit: 10 }),
        }),
      });
      await collection.config.get().then((config) => {
        const indexConfig = config.vectorizers.default.indexConfig as VectorIndexConfigHNSW;
        expect(indexConfig.quantizer).toBeDefined();
        expect(indexConfig.quantizer?.type).toEqual('rq');
        expect((indexConfig.quantizer as RQConfig).bits).toEqual(1);
        expect((indexConfig.quantizer as RQConfig).rescoreLimit).toEqual(10);
      });
    }
  );

  requireAtLeast(1, 36, 0).describe('dropInvertedIndex', () => {
    it('should drop indices from a property', async () => {
      const collectionName = 'TestDropInvertedIndices';
      afters.push(() => client.collections.delete(collectionName));
      const collection = await client.collections.create({
        name: collectionName,
        properties: [
          {
            name: 'testProp',
            dataType: 'text',
          },
        ],
        vectorizers: weaviate.configure.vectors.none(),
      });

      let config = await collection.config.get();
      const prop = config.properties.find((p) => p.name === 'testProp')!;
      expect(prop.indexSearchable).toEqual(true);
      expect(prop.indexFilterable).toEqual(true);

      await collection.config.dropInvertedIndex('testProp', 'searchable');

      config = await collection.config.get();
      const updatedProp = config.properties.find((p) => p.name === 'testProp')!;
      expect(updatedProp.indexSearchable).toEqual(false);
      expect(updatedProp.indexFilterable).toEqual(true);

      await collection.config.dropInvertedIndex('testProp', 'filterable');

      config = await collection.config.get();
      const updatedProp2 = config.properties.find((p) => p.name === 'testProp')!;
      expect(updatedProp2.indexSearchable).toEqual(false);
      expect(updatedProp2.indexFilterable).toEqual(false);
    });
  });

  requireAtLeast(1, 35, 0).it('should create and update Object TTL configuration', async () => {
    const collectionName = 'TestObjectTTL';
    afters.push(() => client.collections.delete(collectionName));
    const collection = await client.collections.create({
      name: collectionName,
      objectTTL: weaviate.configure.objectTTL.deleteByCreationTime({ defaultTTLSeconds: 120 }),
    });

    const created = await collection.config.get();
    expect(created.objectTTL).toBeDefined();
    expect(created.objectTTL.enabled).toEqual(true);
    expect(created.objectTTL.deleteOn).toEqual('creationTime');
    expect(created.objectTTL.defaultTTLSeconds).toEqual(120);

    await collection.config.update({
      objectTTL: weaviate.reconfigure.objectTTL.deleteByUpdateTime({ defaultTTLSeconds: 400 }),
    });

    const updated = await collection.config.get();
    expect(updated.objectTTL).toBeDefined();
    expect(updated.objectTTL.enabled).toEqual(true);
    expect(updated.objectTTL.deleteOn).toEqual('updateTime');
    expect(updated.objectTTL.defaultTTLSeconds).toEqual(400);

    await collection.config.update({
      objectTTL: weaviate.reconfigure.objectTTL.disable(),
    });

    const disabled = await collection.config.get();
    expect(disabled.objectTTL).toBeDefined();
    expect(disabled.objectTTL.enabled).toEqual(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Suite
// ─────────────────────────────────────────────────────────────────────────────
describe('defaultVectorIndexType', () => {
  let client: WeaviateClient;
  let expectedDefaultIndexType: 'hnsw' | 'hfresh';

  beforeAll(async () => {
    client = await weaviate.connectToLocal();
    expectedDefaultIndexType = (await client.getWeaviateVersion()).isAtLeast(1, 37, 5) ? 'hfresh' : 'hnsw';
  }, 60_000);

  afterAll(async () => {
    await client?.close();
  });

  // ── Scenario A: no explicit vectorIndexConfig ──────────────────────────────

  it('Scenario A — selfProvided (default vector), no explicit index config', async () => {
    const name = `DefaultVectorIndexType_A_Self_${Date.now()}`;
    try {
      await client.collections.create({
        name,
        vectorizers: weaviate.configure.vectors.selfProvided(),
      });
      const config = await client.collections.use(name).config.get();
      expect(config.vectorizers.default.indexType).toEqual(expectedDefaultIndexType);
    } finally {
      await client.collections.delete(name).catch(() => undefined);
    }
  });

  it('Scenario A — selfProvided (named vector "main"), no explicit index config', async () => {
    const name = `DefaultVectorIndexType_A_Named_${Date.now()}`;
    try {
      await client.collections.create({
        name,
        vectorizers: weaviate.configure.vectors.selfProvided({ name: 'main' }),
      });
      const config = await client.collections.use(name).config.get();
      expect(config.vectorizers.main.indexType).toEqual(expectedDefaultIndexType);
    } finally {
      await client.collections.delete(name).catch(() => undefined);
    }
  });

  // ── Scenario B: explicit flat vectorIndexConfig ────────────────────────────
  // Explicit choice must be preserved on every version.

  it('Scenario B — selfProvided (default vector), explicit flat index config', async () => {
    const name = `DefaultVectorIndexType_B_Self_${Date.now()}`;
    try {
      await client.collections.create({
        name,
        vectorizers: weaviate.configure.vectors.selfProvided({
          vectorIndexConfig: weaviate.configure.vectorIndex.flat(),
        }),
      });
      const config = await client.collections.use(name).config.get();
      expect(config.vectorizers.default.indexType).toEqual('flat');
    } finally {
      await client.collections.delete(name).catch(() => undefined);
    }
  });

  it('Scenario B — selfProvided (named vector "main"), explicit flat index config', async () => {
    const name = `DefaultVectorIndexType_B_Named_${Date.now()}`;
    try {
      await client.collections.create({
        name,
        vectorizers: weaviate.configure.vectors.selfProvided({
          name: 'main',
          vectorIndexConfig: weaviate.configure.vectorIndex.flat(),
        }),
      });
      const config = await client.collections.use(name).config.get();
      expect(config.vectorizers.main.indexType).toEqual('flat');
    } finally {
      await client.collections.delete(name).catch(() => undefined);
    }
  });
}, 120_000);

requireAtLeast(1, 37, 2).describe('Reconfiguring the inverted index', () => {
  let client: WeaviateClient;

  beforeAll(async () => {
    client = await weaviate.connectToLocal();
  });

  it('should keep stopwordPresets when an update leaves them unset', async () => {
    const name = `ReconfigureKeepsStopwordPresets_${Date.now()}`;
    try {
      const collection = await client.collections.create({
        name,
        invertedIndex: weaviate.configure.invertedIndex({ stopwordPresets: { fr: ['le', 'la'] } }),
        vectorizers: weaviate.configure.vectors.none(),
      });
      await collection.config.update({
        invertedIndex: weaviate.reconfigure.invertedIndex({ bm25b: 0.7, bm25k1: 1.1 }),
      });
      const config = await collection.config.get();
      expect(config.invertedIndex.bm25.b).toEqual(0.7);
      expect(config.invertedIndex.stopwordPresets).toEqual({ fr: ['le', 'la'] });
    } finally {
      await client.collections.delete(name).catch(() => undefined);
    }
  });

  it('should keep the other bm25 parameter when an update sets only one', async () => {
    const name = `ReconfigurePartialBm25_${Date.now()}`;
    try {
      const collection = await client.collections.create({
        name,
        invertedIndex: weaviate.configure.invertedIndex({ bm25b: 0 }),
        vectorizers: weaviate.configure.vectors.none(),
      });
      expect((await collection.config.get()).invertedIndex.bm25.b).toEqual(0);

      await collection.config.update({ invertedIndex: weaviate.reconfigure.invertedIndex({ bm25k1: 1.5 }) });
      expect((await collection.config.get()).invertedIndex.bm25).toEqual({ b: 0, k1: 1.5 });

      await collection.config.update({ invertedIndex: weaviate.reconfigure.invertedIndex({ bm25b: 0.7 }) });
      expect((await collection.config.get()).invertedIndex.bm25).toEqual({ b: 0.7, k1: 1.5 });

      await collection.config.update({ invertedIndex: weaviate.reconfigure.invertedIndex({ bm25b: 0 }) });
      expect((await collection.config.get()).invertedIndex.bm25).toEqual({ b: 0, k1: 1.5 });
    } finally {
      await client.collections.delete(name).catch(() => undefined);
    }
  });
});

requireAtLeast(1, 34, 1).describe('Tokenizer user dictionaries', () => {
  let client: WeaviateClient;

  beforeAll(async () => {
    client = await weaviate.connectToLocal();
  });

  const ja = weaviate.configure.tokenizerUserDict('kagome_ja', {
    Weaviate: 'We Aviate',
    東京スカイツリー: '東京 スカイツリー',
  });
  const kr = weaviate.configure.tokenizerUserDict('kagome_kr', { 위비에이트: '위비 에이트' });

  const withCollection = async (
    prefix: string,
    options: Omit<Parameters<WeaviateClient['collections']['create']>[0], 'name'>,
    test: (collection: Collection) => Promise<void>
  ) => {
    const name = `${prefix}_${Date.now()}`;
    try {
      await test(
        await client.collections.create({ name, vectorizers: weaviate.configure.vectors.none(), ...options })
      );
    } finally {
      await client.collections.delete(name).catch(() => undefined);
    }
  };

  it('should create a collection with user dictionaries for both Kagome tokenizers', () =>
    withCollection(
      'TokenizerUserDictCreate',
      { invertedIndex: weaviate.configure.invertedIndex({ tokenizerUserDict: [ja, kr] }) },
      async (collection) => {
        const config = await collection.config.get();
        expect(config.invertedIndex.tokenizerUserDict).toEqual<TokenizerUserDict[]>([ja, kr]);
      }
    ));

  it('should not report user dictionaries for a collection without them', () =>
    withCollection('TokenizerUserDictAbsent', {}, async (collection) => {
      const config = await collection.config.get();
      expect(config.invertedIndex.tokenizerUserDict).toBeUndefined();
    }));

  it('should replace and remove user dictionaries on update', () =>
    withCollection(
      'TokenizerUserDictUpdate',
      { invertedIndex: weaviate.configure.invertedIndex({ tokenizerUserDict: [ja] }) },
      async (collection) => {
        await collection.config.update({
          invertedIndex: weaviate.reconfigure.invertedIndex({ tokenizerUserDict: [kr] }),
        });
        expect((await collection.config.get()).invertedIndex.tokenizerUserDict).toEqual([kr]);

        await collection.config.update({
          invertedIndex: weaviate.reconfigure.invertedIndex({ tokenizerUserDict: [] }),
        });
        expect((await collection.config.get()).invertedIndex.tokenizerUserDict).toBeUndefined();
      }
    ));

  // Before 1.38.8, tokenizing kagome_ja text with a user dictionary hangs on the server.
  // Needs ENABLE_TOKENIZER_KAGOME_JA (ci/docker-compose.yml).
  requireAtLeast(1, 38, 8).it(
    'should apply the dictionary when indexing and searching kagome_ja text',
    async () => {
      const properties = [
        { name: 'title', dataType: 'text' as const, tokenization: weaviate.configure.tokenization.KAGOME_JA },
      ];
      // "Weaviate" is a single token by default; the dictionary splits it into "We" and "Aviate".
      // The /tokenize endpoints ignore per-collection dictionaries, so search is the signal.
      await withCollection('TokenizerUserDictPlain', { properties }, async (plain) => {
        await withCollection(
          'TokenizerUserDictSearch',
          { properties, invertedIndex: weaviate.configure.invertedIndex({ tokenizerUserDict: [ja] }) },
          async (withDict) => {
            await plain.data.insert({ title: 'Weaviate' });
            await withDict.data.insert({ title: 'Weaviate' });
            expect((await plain.query.bm25('Aviate')).objects).toHaveLength(0);
            expect((await withDict.query.bm25('Aviate')).objects).toHaveLength(1);
            expect((await withDict.query.bm25('Weaviate')).objects).toHaveLength(1);
          }
        );
      });
    }
  );
});

requireAtLeast(1, 36, 0).describe('Reconfiguring vector indexes', () => {
  let client: WeaviateClient;

  beforeAll(async () => {
    client = await weaviate.connectToLocal();
  });

  it('should update the RQ rescoreLimit of an hfresh index', async () => {
    const name = `ReconfigureHFreshRescoreLimit_${Date.now()}`;
    try {
      const collection = await client.collections.create({
        name,
        vectorizers: weaviate.configure.vectors.none({
          vectorIndexConfig: weaviate.configure.vectorIndex.hfresh(),
        }),
      });
      await collection.config.update({
        vectorizers: weaviate.reconfigure.vectors.update({
          vectorIndexConfig: weaviate.reconfigure.vectorIndex.hfresh({
            quantizer: weaviate.reconfigure.vectorIndex.quantizer.rq({ rescoreLimit: 30 }),
          }),
        }),
      });
      const config = await collection.config.get();
      expect((config.vectorizers.default.indexConfig as VectorIndexConfigHFresh).quantizer).toEqual(
        expect.objectContaining({ type: 'rq', rescoreLimit: 30 })
      );
    } finally {
      await client.collections.delete(name).catch(() => undefined);
    }
  });

  it('should create and update the maxPostingSizeKb of an hfresh index', async () => {
    const name = `ReconfigureHFreshMaxPostingSize_${Date.now()}`;
    try {
      const collection = await client.collections.create({
        name,
        vectorizers: weaviate.configure.vectors.none({
          vectorIndexConfig: weaviate.configure.vectorIndex.hfresh({ maxPostingSizeKb: 96 }),
        }),
      });
      const stored = async () =>
        ((await collection.config.get()).vectorizers.default.indexConfig as VectorIndexConfigHFresh)
          .maxPostingSizeKb;
      const update = (options: { maxPostingSizeKb?: number; searchProbe?: number }) =>
        collection.config.update({
          vectorizers: weaviate.reconfigure.vectors.update({
            vectorIndexConfig: weaviate.reconfigure.vectorIndex.hfresh(options),
          }),
        });
      expect(await stored()).toEqual(96);
      await update({ maxPostingSizeKb: 120 });
      expect(await stored()).toEqual(120);
      await update({ searchProbe: 100 });
      expect(await stored()).toEqual(120);
    } finally {
      await client.collections.delete(name).catch(() => undefined);
    }
  });

  it('should keep the dynamic threshold when an update sets only the hnsw index', async () => {
    const asyncIndexing = await weaviate.connectToLocal({ port: 8078, grpcPort: 50049 }); // dynamic needs async indexing
    const name = `ReconfigureDynamicThreshold_${Date.now()}`;
    try {
      const collection = await asyncIndexing.collections.create({
        name,
        vectorizers: weaviate.configure.vectors.none({
          vectorIndexConfig: weaviate.configure.vectorIndex.dynamic({ threshold: 5000 }),
        }),
      });
      await collection.config.update({
        vectorizers: weaviate.reconfigure.vectors.update({
          vectorIndexConfig: weaviate.reconfigure.vectorIndex.dynamic({ hnsw: { ef: 50 } }),
        }),
      });
      const indexConfig = (await collection.config.get()).vectorizers.default
        .indexConfig as VectorIndexConfigDynamic;
      expect(indexConfig.threshold).toEqual(5000);
      expect(indexConfig.hnsw.ef).toEqual(50);
    } finally {
      await asyncIndexing.collections.delete(name).catch(() => undefined);
      await asyncIndexing.close();
    }
  });

  it('should update only the named vector in a single update', async () => {
    const name = `ReconfigureSingleNamedVector_${Date.now()}`;
    try {
      const collection = await client.collections.create({
        name,
        vectorizers: ['a', 'default'].map((vector) =>
          weaviate.configure.vectors.selfProvided({
            name: vector,
            vectorIndexConfig: weaviate.configure.vectorIndex.hnsw({ ef: 99 }),
          })
        ),
      });
      await collection.config.update({
        vectorizers: weaviate.reconfigure.vectors.update({
          name: 'a',
          vectorIndexConfig: weaviate.reconfigure.vectorIndex.hnsw({ ef: 50 }),
        }),
      });
      const { vectorizers } = await collection.config.get();
      expect((vectorizers.a.indexConfig as VectorIndexConfigHNSW).ef).toEqual(50);
      expect((vectorizers.default.indexConfig as VectorIndexConfigHNSW).ef).toEqual(99);
    } finally {
      await client.collections.delete(name).catch(() => undefined);
    }
  });

  it('should reject an update with an unknown vector name and leave the config unchanged', async () => {
    const name = `ReconfigureUnknownVector_${Date.now()}`;
    try {
      const collection = await client.collections.create({
        name,
        vectorizers: weaviate.configure.vectors.selfProvided({
          name: 'a',
          vectorIndexConfig: weaviate.configure.vectorIndex.hnsw({ ef: 99 }),
        }),
      });
      const before = await collection.config.get();
      const efUpdate = (vector: string) =>
        weaviate.reconfigure.vectors.update({
          name: vector,
          vectorIndexConfig: weaviate.reconfigure.vectorIndex.hnsw({ ef: 50 }),
        });
      const expectRejected = (update: Promise<void>) =>
        expect(update).rejects.toThrow(
          'Vector config with name zzz does not exist in the existing vector config'
        );
      await expectRejected(collection.config.update({ vectorizers: efUpdate('zzz') }));
      await expectRejected(collection.config.update({ vectorizers: [efUpdate('zzz')] }));
      await expectRejected(collection.config.update({ vectorizers: [efUpdate('a'), efUpdate('zzz')] }));
      expect(await collection.config.get()).toEqual(before);
    } finally {
      await client.collections.delete(name).catch(() => undefined);
    }
  });
});

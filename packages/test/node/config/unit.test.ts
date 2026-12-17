import { MergeWithExisting } from '@weaviate/core/config/classes.js';
import {
  GenerativeCohereConfig,
  RerankerCohereConfig,
  VectorIndexConfigHFresh,
} from '@weaviate/core/config/types';
import { classToCollection, makeVectorsConfig } from '@weaviate/core/config/utils.js';
import { configure, reconfigure } from '@weaviate/core/configure';
import {
  WeaviateClass,
  WeaviateInvertedIndexConfig,
  WeaviateModuleConfig,
  WeaviateMultiTenancyConfig,
  WeaviateVectorsConfig,
} from '@weaviate/core/openapi/types.js';
import { describe, expect, it } from 'vitest';

describe('Unit testing of the MergeWithExisting class', () => {
  const deepCopy = (config: any) => JSON.parse(JSON.stringify(config));

  const invertedIndex: WeaviateInvertedIndexConfig = {
    bm25: {
      b: 0.8,
      k1: 1.3,
    },
    cleanupIntervalSeconds: 61,
    indexPropertyLength: true,
    indexTimestamps: true,
    stopwords: {
      preset: 'en',
    },
  };

  const hnswVectorConfig: WeaviateVectorsConfig = {
    name: {
      vectorIndexConfig: {
        skip: false,
        cleanupIntervalSeconds: 300,
        maxConnections: 64,
        efConstruction: 128,
        ef: -1,
        dynamicEfMin: 100,
        dynamicEfMax: 500,
        dynamicEfFactor: 8,
        vectorCacheMaxObjects: 1000000000000,
        flatSearchCutoff: 40000,
        distance: 'cosine',
        pq: {
          enabled: false,
          bitCompression: false,
          segments: 0,
          centroids: 256,
          trainingLimit: 100000,
          encoder: {
            type: 'kmeans',
            distribution: 'log-normal',
          },
        },
        bq: {
          enabled: false,
        },
        sq: {
          enabled: false,
        },
      },
      vectorIndexType: 'hnsw',
      vectorizer: {
        'text2vec-contextionary': {
          properties: ['name'],
          vectorizeCollectionName: false,
        },
      },
    },
  };

  it('should merge a full invertedIndexUpdate with existing schema', () => {
    const merged = MergeWithExisting.invertedIndex(deepCopy(invertedIndex), {
      bm25: {
        b: 0.9,
        k1: 1.4,
      },
      cleanupIntervalSeconds: 62,
      stopwords: {
        additions: ['foo', 'bar'],
        preset: 'none',
        removals: ['baz'],
      },
    });
    expect(merged).toEqual({
      bm25: {
        b: 0.9,
        k1: 1.4,
      },
      cleanupIntervalSeconds: 62,
      indexPropertyLength: true,
      indexTimestamps: true,
      stopwords: {
        preset: 'none',
        additions: ['foo', 'bar'],
        removals: ['baz'],
      },
    });
  });

  const flatVectorConfig: WeaviateVectorsConfig = {
    name: {
      vectorIndexConfig: {
        distance: 'cosine',
        vectorCacheMaxObjects: 1000000000000,
        pq: {
          enabled: false,
          rescoreLimit: -1,
          cache: false,
        },
        bq: {
          enabled: false,
          rescoreLimit: -1,
          cache: false,
        },
      },
      vectorIndexType: 'flat',
      vectorizer: {
        'text2vec-contextionary': {
          properties: ['name'],
          vectorizeCollectionName: false,
        },
      },
    },
  };

  const multiTenancyConfig: WeaviateMultiTenancyConfig = {
    enabled: true,
    autoTenantActivation: false,
    autoTenantCreation: false,
  };

  const moduleConfig: WeaviateModuleConfig = {
    'generative-cohere': {
      kProperty: 0.1,
      model: 'model',
      maxTokensProperty: '5',
      returnLikelihoodsProperty: 'likelihoods',
      stopSequencesProperty: ['and'],
      temperatureProperty: 5.2,
    },
    'reranker-cohere': {},
  };

  it('should merge a partial invertedIndexUpdate with existing schema', () => {
    const merged = MergeWithExisting.invertedIndex(deepCopy(invertedIndex), {
      bm25: {
        b: 0.9,
      },
      stopwords: {
        removals: ['baz'],
      },
    });
    expect(merged).toEqual({
      bm25: {
        b: 0.9,
        k1: 1.3,
      },
      cleanupIntervalSeconds: 61,
      indexPropertyLength: true,
      indexTimestamps: true,
      stopwords: {
        preset: 'en',
        removals: ['baz'],
      },
    });
  });

  const jaUserDict = { tokenizer: 'kagome_ja', replacements: [{ source: 'Weaviate', target: 'We Aviate' }] };
  const krUserDict = {
    tokenizer: 'kagome_kr',
    replacements: [{ source: '위비에이트', target: '위비 에이트' }],
  };

  // toStrictEqual also fails on keys left as undefined, which would drop them from the PUT body.
  it.each([
    {
      name: 'a partial update',
      current: { ...invertedIndex, stopwordPresets: { fr: ['le', 'la'] } },
      update: reconfigure.invertedIndex({ cleanupIntervalSeconds: 62 }),
      want: { ...invertedIndex, stopwordPresets: { fr: ['le', 'la'] }, cleanupIntervalSeconds: 62 },
    },
    {
      name: 'a partial bm25 and stopwords update',
      current: { ...invertedIndex, stopwords: { preset: 'en', additions: ['x'] } },
      update: reconfigure.invertedIndex({ bm25b: 0.7, stopwordsRemovals: ['a'] }),
      want: {
        ...invertedIndex,
        bm25: { b: 0.7, k1: 1.3 },
        stopwords: { preset: 'en', additions: ['x'], removals: ['a'] },
      },
    },
    {
      name: 'bm25 b set to 0',
      current: invertedIndex,
      update: reconfigure.invertedIndex({ bm25b: 0 }),
      want: { ...invertedIndex, bm25: { b: 0, k1: 1.3 } },
    },
    {
      name: 'a new tokenizerUserDict',
      current: { ...invertedIndex, tokenizerUserDict: [jaUserDict] },
      update: reconfigure.invertedIndex({
        tokenizerUserDict: [reconfigure.tokenizerUserDict('kagome_kr', { 위비에이트: '위비 에이트' })],
      }),
      want: { ...invertedIndex, tokenizerUserDict: [krUserDict] },
    },
    {
      name: 'tokenizerUserDict left unset',
      current: { ...invertedIndex, tokenizerUserDict: [jaUserDict] },
      update: reconfigure.invertedIndex({ bm25b: 0.7, bm25k1: 1.1 }),
      want: { ...invertedIndex, bm25: { b: 0.7, k1: 1.1 }, tokenizerUserDict: [jaUserDict] },
    },
    {
      name: 'an empty tokenizerUserDict',
      current: { ...invertedIndex, tokenizerUserDict: [jaUserDict] },
      update: reconfigure.invertedIndex({ tokenizerUserDict: [] }),
      want: { ...invertedIndex, tokenizerUserDict: [] },
    },
  ])('should merge an invertedIndex update with $name', ({ current, update, want }) => {
    expect(MergeWithExisting.invertedIndex(deepCopy(current), update)).toStrictEqual(want);
  });

  it('should merge a no quantizer HNSW vectorIndexConfig with existing schema', () => {
    const merged = MergeWithExisting.vectors(deepCopy(hnswVectorConfig), [
      {
        name: 'name',
        vectorIndex: {
          name: 'hnsw',
          config: {
            skip: true,
            cleanupIntervalSeconds: 301,
            maxConnections: 65,
            efConstruction: 129,
            ef: -2,
            dynamicEfMin: 101,
            dynamicEfMax: 501,
            dynamicEfFactor: 9,
            vectorCacheMaxObjects: 1000000000001,
            flatSearchCutoff: 40001,
            distance: 'euclidean',
          },
        },
      },
    ]);
    expect(merged).toEqual({
      name: {
        vectorIndexConfig: {
          ...hnswVectorConfig.name.vectorIndexConfig,
          skip: true,
          cleanupIntervalSeconds: 301,
          maxConnections: 65,
          efConstruction: 129,
          ef: -2,
          dynamicEfMin: 101,
          dynamicEfMax: 501,
          dynamicEfFactor: 9,
          vectorCacheMaxObjects: 1000000000001,
          flatSearchCutoff: 40001,
          distance: 'euclidean',
        },
        vectorIndexType: 'hnsw',
        vectorizer: {
          'text2vec-contextionary': {
            properties: ['name'],
            vectorizeCollectionName: false,
          },
        },
      },
    });
  });

  it('should merge a PQ quantizer HNSW vectorIndexConfig with existing schema', () => {
    const merged = MergeWithExisting.vectors(deepCopy(hnswVectorConfig), [
      {
        name: 'name',
        vectorIndex: {
          name: 'hnsw',
          config: {
            quantizer: {
              type: 'pq',
              bitCompression: true,
              segments: 1,
              centroids: 512,
              trainingLimit: 200000,
              encoder: {
                type: 'kmeans',
                distribution: 'normal',
              },
            },
          },
        },
      },
    ]);
    expect(merged).toEqual({
      name: {
        vectorIndexConfig: {
          ...hnswVectorConfig.name.vectorIndexConfig,
          pq: {
            enabled: true,
            bitCompression: true,
            segments: 1,
            centroids: 512,
            trainingLimit: 200000,
            encoder: {
              type: 'kmeans',
              distribution: 'normal',
            },
          },
        },
        vectorIndexType: 'hnsw',
        vectorizer: {
          'text2vec-contextionary': {
            properties: ['name'],
            vectorizeCollectionName: false,
          },
        },
      },
    });
  });

  it('should merge a BQ quantizer HNSW vectorIndexConfig with existing schema', () => {
    const merged = MergeWithExisting.vectors(deepCopy(hnswVectorConfig), [
      {
        name: 'name',
        vectorIndex: {
          name: 'hnsw',
          config: {
            quantizer: {
              type: 'bq',
              rescoreLimit: 1000,
            },
          },
        },
      },
    ]);
    expect(merged).toEqual({
      name: {
        vectorIndexConfig: {
          ...hnswVectorConfig.name.vectorIndexConfig,
          bq: {
            enabled: true,
            rescoreLimit: 1000,
          },
        },
        vectorIndexType: 'hnsw',
        vectorizer: {
          'text2vec-contextionary': {
            properties: ['name'],
            vectorizeCollectionName: false,
          },
        },
      },
    });
  });

  it('should merge a SQ quantizer HNSW vectorIndexConfig with existing schema', () => {
    const merged = MergeWithExisting.vectors(deepCopy(hnswVectorConfig), [
      {
        name: 'name',
        vectorIndex: {
          name: 'hnsw',
          config: {
            quantizer: {
              type: 'sq',
              rescoreLimit: 1000,
              trainingLimit: 10000,
            },
          },
        },
      },
    ]);
    expect(merged).toEqual({
      name: {
        vectorIndexConfig: {
          ...hnswVectorConfig.name.vectorIndexConfig,
          sq: {
            enabled: true,
            rescoreLimit: 1000,
            trainingLimit: 10000,
          },
        },
        vectorIndexType: 'hnsw',
        vectorizer: {
          'text2vec-contextionary': {
            properties: ['name'],
            vectorizeCollectionName: false,
          },
        },
      },
    });
  });

  it('should merge a RQ quantizer HNSW vectorIndexConfig with existing schema', () => {
    const merged = MergeWithExisting.vectors(deepCopy(hnswVectorConfig), [
      {
        name: 'name',
        vectorIndex: {
          name: 'hnsw',
          config: {
            quantizer: {
              type: 'rq',
              rescoreLimit: 1000,
              bits: 128,
            },
          },
        },
      },
    ]);
    expect(merged).toEqual({
      name: {
        vectorIndexConfig: {
          ...hnswVectorConfig.name.vectorIndexConfig,
          rq: {
            enabled: true,
            rescoreLimit: 1000,
            bits: 128,
          },
        },
        vectorIndexType: 'hnsw',
        vectorizer: {
          'text2vec-contextionary': {
            properties: ['name'],
            vectorizeCollectionName: false,
          },
        },
      },
    });
  });

  it.each([
    {
      name: 'no encoder options',
      options: { rescoreFactor: 3 },
      want: { type: 'tile', distribution: 'normal' },
    },
    {
      name: 'only the encoder type',
      options: { pqEncoderType: 'kmeans' as const },
      want: { type: 'kmeans', distribution: 'normal' },
    },
    {
      name: 'only the encoder distribution',
      options: { pqEncoderDistribution: 'log-normal' as const },
      want: { type: 'tile', distribution: 'log-normal' },
    },
    {
      name: 'both encoder options',
      options: { pqEncoderType: 'kmeans' as const, pqEncoderDistribution: 'log-normal' as const },
      want: { type: 'kmeans', distribution: 'log-normal' },
    },
  ])('should keep the unspecified PQ encoder fields when updating with $name', ({ options, want }) => {
    const existing = deepCopy(hnswVectorConfig);
    existing.name.vectorIndexConfig.pq = {
      ...existing.name.vectorIndexConfig.pq,
      enabled: true,
      encoder: { type: 'tile', distribution: 'normal' },
    };
    const merged = MergeWithExisting.vectors(existing, [
      {
        name: 'name',
        vectorIndex: reconfigure.vectorIndex.hnsw({
          quantizer: reconfigure.vectorIndex.quantizer.pq(options),
        }),
      },
    ]);
    expect((merged?.name.vectorIndexConfig?.pq as any).encoder).toEqual(want);
  });

  it('should merge a BQ quantizer Flat vectorIndexConfig with existing schema', () => {
    const merged = MergeWithExisting.vectors(deepCopy(flatVectorConfig), [
      {
        name: 'name',
        vectorIndex: {
          name: 'hnsw',
          config: {
            quantizer: {
              type: 'bq',
              rescoreLimit: 1000,
            },
          },
        },
      },
    ]);
    expect(merged).toEqual({
      name: {
        vectorIndexConfig: {
          ...flatVectorConfig.name.vectorIndexConfig,
          bq: {
            cache: false,
            enabled: true,
            rescoreLimit: 1000,
          },
        },
        vectorIndexType: 'flat',
        vectorizer: {
          'text2vec-contextionary': {
            properties: ['name'],
            vectorizeCollectionName: false,
          },
        },
      },
    });
  });

  it('should merge full multi tenancy config with existing schema', () => {
    const merged = MergeWithExisting.multiTenancy(deepCopy(multiTenancyConfig), {
      autoTenantActivation: true,
      autoTenantCreation: true,
    });
    expect(merged).toEqual({
      enabled: true,
      autoTenantActivation: true,
      autoTenantCreation: true,
    });
  });

  it('should merge a generative config with existing schema', () => {
    const merged = MergeWithExisting.generative(deepCopy(moduleConfig), {
      name: 'generative-cohere',
      config: {
        kProperty: 0.2,
      } as GenerativeCohereConfig,
    });
    expect(merged).toEqual({
      ...moduleConfig,
      'generative-cohere': {
        ...(moduleConfig['generative-cohere'] as any),
        kProperty: 0.2,
      } as GenerativeCohereConfig,
    });
  });

  it('should merge a reranker config with existing schema', () => {
    const merged = MergeWithExisting.reranker(deepCopy(moduleConfig), {
      name: 'reranker-cohere',
      config: {
        model: 'other',
      } as RerankerCohereConfig,
    });
    expect(merged).toEqual({
      ...moduleConfig,
      'reranker-cohere': {
        ...(moduleConfig['reranker-cohere'] as any),
        model: 'other',
      } as RerankerCohereConfig,
    });
  });

  const mergeIndex = (current: any, vectorIndex: any) =>
    MergeWithExisting.vectors({ name: { vectorIndexConfig: deepCopy(current) } }, [
      { name: 'name', vectorIndex },
    ]).name.vectorIndexConfig;
  const hfreshIndex = {
    distance: 'cosine',
    maxPostingSizeKB: 48,
    searchProbe: 80,
    rq: { enabled: true, bits: 1, rescoreLimit: 350 },
  };
  const hnswIndex = { distance: 'cosine', ef: 99, efConstruction: 128 };
  const { quantizer } = reconfigure.vectorIndex;

  it.each([
    {
      name: 'an hfresh RQ rescoreLimit',
      current: hfreshIndex,
      update: reconfigure.vectorIndex.hfresh({ quantizer: quantizer.rq({ rescoreLimit: 30 }) }),
      want: { ...hfreshIndex, rq: { enabled: true, bits: 1, rescoreLimit: 30 } },
    },
    {
      name: 'undefined hfresh options',
      current: hfreshIndex,
      update: reconfigure.vectorIndex.hfresh({
        searchProbe: undefined,
        quantizer: quantizer.rq({ bits: undefined, rescoreLimit: 0 }),
      }),
      want: { ...hfreshIndex, rq: { enabled: true, bits: 1, rescoreLimit: 0 } },
    },
    {
      name: 'an hfresh maxPostingSizeKb',
      current: hfreshIndex,
      update: reconfigure.vectorIndex.hfresh({ maxPostingSizeKb: 96 }),
      want: { ...hfreshIndex, maxPostingSizeKB: 96 },
    },
    {
      name: 'an undefined hfresh maxPostingSizeKb',
      current: hfreshIndex,
      update: reconfigure.vectorIndex.hfresh({ maxPostingSizeKb: undefined, searchProbe: 100 }),
      want: { ...hfreshIndex, searchProbe: 100 },
    },
    {
      name: 'an hfresh maxPostingSizeKB from plain JS',
      current: hfreshIndex,
      update: reconfigure.vectorIndex.hfresh({ maxPostingSizeKB: 120 } as any),
      want: { ...hfreshIndex, maxPostingSizeKB: 120 },
    },
    {
      name: 'undefined hnsw and RQ options',
      current: { ...hnswIndex, rq: { enabled: true, bits: 1, rescoreLimit: 20 } },
      update: reconfigure.vectorIndex.hnsw({
        ef: undefined,
        quantizer: quantizer.rq({ bits: undefined, rescoreLimit: 60 }),
      }),
      want: { ...hnswIndex, rq: { enabled: true, bits: 1, rescoreLimit: 60 } },
    },
    {
      name: 'undefined BQ options',
      current: { ...hnswIndex, bq: { enabled: true, rescoreLimit: 25 } },
      update: reconfigure.vectorIndex.hnsw({
        quantizer: quantizer.bq({ rescoreLimit: undefined, cache: false }),
      }),
      want: { ...hnswIndex, bq: { enabled: true, rescoreLimit: 25, cache: false } },
    },
    {
      name: 'undefined SQ options',
      current: { ...hnswIndex, sq: { enabled: true, rescoreLimit: 25, trainingLimit: 1000 } },
      update: reconfigure.vectorIndex.hnsw({
        quantizer: quantizer.sq({ rescoreLimit: undefined, trainingLimit: 2000 }),
      }),
      want: { ...hnswIndex, sq: { enabled: true, rescoreLimit: 25, trainingLimit: 2000 } },
    },
    {
      name: 'undefined PQ options',
      current: {
        ...hnswIndex,
        pq: {
          enabled: true,
          centroids: 256,
          trainingLimit: 5000,
          encoder: { type: 'tile', distribution: 'normal' },
        },
      },
      update: reconfigure.vectorIndex.hnsw({
        quantizer: quantizer.pq({ trainingLimit: undefined, centroids: 128 }),
      }),
      want: {
        ...hnswIndex,
        pq: {
          enabled: true,
          centroids: 128,
          trainingLimit: 5000,
          encoder: { type: 'tile', distribution: 'normal' },
        },
      },
    },
    {
      name: 'undefined flat options',
      current: {
        distance: 'cosine',
        vectorCacheMaxObjects: 5000,
        pq: { enabled: false },
        bq: { enabled: true, cache: true, rescoreLimit: 25 },
      },
      update: reconfigure.vectorIndex.flat({
        vectorCacheMaxObjects: undefined,
        quantizer: quantizer.bq({ cache: undefined, rescoreLimit: 40 }),
      }),
      want: {
        distance: 'cosine',
        vectorCacheMaxObjects: 5000,
        pq: { enabled: false },
        bq: { enabled: true, cache: true, rescoreLimit: 40 },
      },
    },
    {
      name: 'a dynamic update without a threshold',
      current: { distance: 'cosine', threshold: 5000, hnsw: hnswIndex, flat: { distance: 'cosine' } },
      update: reconfigure.vectorIndex.dynamic({ hnsw: { ef: 50 } }),
      want: {
        distance: 'cosine',
        threshold: 5000,
        hnsw: { ...hnswIndex, ef: 50 },
        flat: { distance: 'cosine' },
        type: 'dynamic',
      },
    },
  ])('should keep the stored vector index values with $name', ({ current, update, want }) => {
    expect(mergeIndex(current, update)).toStrictEqual(want);
  });

  it('should reject a quantizer other than RQ on an hfresh index', () => {
    expect(() =>
      mergeIndex(hfreshIndex, reconfigure.vectorIndex.hfresh({ quantizer: quantizer.pq() }))
    ).toThrow('Cannot update the quantizer type of an enabled vector index.');
  });

  const efUpdate = (name?: string) =>
    reconfigure.vectors.update({ name, vectorIndexConfig: reconfigure.vectorIndex.hnsw({ ef: 50 }) });
  it.each([
    {
      name: 'a named update',
      vectorConfig: { a: { vectorIndexConfig: hnswIndex }, default: { vectorIndexConfig: hnswIndex } },
      update: efUpdate('a'),
      want: { a: { vectorIndexConfig: { ...hnswIndex, ef: 50 } }, default: { vectorIndexConfig: hnswIndex } },
    },
    {
      name: 'a named update without a default vector',
      vectorConfig: { a: { vectorIndexConfig: hnswIndex } },
      update: efUpdate('a'),
      want: { a: { vectorIndexConfig: { ...hnswIndex, ef: 50 } } },
    },
    {
      name: 'an unnamed update',
      vectorConfig: { a: { vectorIndexConfig: hnswIndex }, default: { vectorIndexConfig: hnswIndex } },
      update: efUpdate(),
      want: { a: { vectorIndexConfig: hnswIndex }, default: { vectorIndexConfig: { ...hnswIndex, ef: 50 } } },
    },
  ])('should merge only the targeted vector with $name', ({ vectorConfig, update, want }) => {
    const merged = MergeWithExisting.schema(
      { class: 'X', vectorConfig: deepCopy(vectorConfig) },
      { vectorizers: update }
    );
    expect(merged.vectorConfig).toStrictEqual(want);
  });

  it.each([
    { name: 'an unknown named update', vectorConfig: { a: {} }, update: efUpdate('zzz'), missing: 'zzz' },
    {
      name: 'an unknown name in an array',
      vectorConfig: { a: {} },
      update: [efUpdate('zzz')],
      missing: 'zzz',
    },
    {
      name: 'a valid and an unknown name in an array',
      vectorConfig: { a: { vectorIndexConfig: hnswIndex } },
      update: [efUpdate('a'), efUpdate('zzz')],
      missing: 'zzz',
    },
    {
      name: 'an unnamed update without a default vector',
      vectorConfig: { a: {} },
      update: efUpdate(),
      missing: 'default',
    },
    {
      name: 'an inherited property name',
      vectorConfig: { a: {} },
      update: efUpdate('constructor'),
      missing: 'constructor',
    },
    {
      name: 'a named update on a legacy collection',
      vectorConfig: undefined,
      update: efUpdate('a'),
      missing: 'a',
    },
  ])('should reject $name', ({ vectorConfig, update, missing }) => {
    expect(() =>
      MergeWithExisting.schema(
        { class: 'X', vectorConfig: vectorConfig as WeaviateVectorsConfig, vectorIndexConfig: hnswIndex },
        { vectorizers: update }
      )
    ).toThrow(`Vector config with name ${missing} does not exist in the existing vector config`);
  });

  it.each([undefined, 'default'])('should update the legacy vector index with the name %s', (name) => {
    const merged = MergeWithExisting.schema(
      { class: 'X', vectorIndexConfig: deepCopy(hnswIndex) },
      { vectorizers: efUpdate(name) }
    );
    expect(merged.vectorIndexConfig).toStrictEqual({ ...hnswIndex, ef: 50 });
  });

  it.each([
    {
      name: 'multiTenancy',
      merge: () =>
        MergeWithExisting.multiTenancy(
          { ...multiTenancyConfig, autoTenantActivation: true },
          reconfigure.multiTenancy({ autoTenantCreation: true })
        ),
      want: { enabled: true, autoTenantActivation: true, autoTenantCreation: true },
    },
    {
      name: 'replication',
      merge: () =>
        MergeWithExisting.replication(
          { factor: 3, asyncEnabled: false, deletionStrategy: 'TimeBasedResolution' },
          reconfigure.replication({ asyncEnabled: true })
        ),
      want: { factor: 3, asyncEnabled: true, deletionStrategy: 'TimeBasedResolution' },
    },
    {
      name: 'generative',
      merge: () =>
        MergeWithExisting.generative(
          deepCopy(moduleConfig),
          reconfigure.generative.cohere({ temperature: null as any })
        )['generative-cohere'],
      want: { ...(moduleConfig['generative-cohere'] as any), temperatureProperty: null },
    },
    {
      name: 'reranker',
      merge: () =>
        MergeWithExisting.reranker(
          { 'reranker-cohere': { model: 'rerank-v3.5' } },
          reconfigure.reranker.cohere({ model: undefined })
        )['reranker-cohere'],
      want: { model: 'rerank-v3.5' },
    },
  ])('should keep the stored $name values an update leaves undefined', ({ merge, want }) => {
    expect(merge()).toStrictEqual(want);
  });
});

describe('makeVectorsConfig', () => {
  it('should omit vectorIndexType and vectorIndexConfig when no index options are provided', () => {
    const vec = configure.vectors.text2VecOpenAI({ name: 'default' });
    expect(vec.vectorIndex).toBeUndefined();

    const { vectorsConfig } = makeVectorsConfig(vec);
    const entry = vectorsConfig!.default;
    expect(entry).toBeDefined();
    expect(entry.vectorIndexType).toBeUndefined();
    expect(entry.vectorIndexConfig).toBeUndefined();
    expect(entry.vectorizer).toBeDefined();
  });

  it('should include vectorIndexType and vectorIndexConfig when vectorIndex is defined', () => {
    const vec = configure.vectors.text2VecOpenAI({
      name: 'default',
      vectorIndexConfig: configure.vectorIndex.hnsw(),
    });
    expect(vec.vectorIndex).toBeDefined();

    const { vectorsConfig } = makeVectorsConfig(vec);
    const entry = vectorsConfig!.default;
    expect(entry.vectorIndexType).toBe('hnsw');
    expect(entry.vectorIndexConfig).toBeDefined();
  });

  it('should serialize a MUVERA multi-vector config on an HFresh index', () => {
    const vec = configure.multiVectors.multi2VecWeaviate({
      name: 'pages',
      imageField: 'page',
      vectorIndexConfig: configure.vectorIndex.hfresh({
        quantizer: configure.vectorIndex.quantizer.rq({ bits: 1 }),
      }),
      encoding: configure.vectorIndex.multiVector.encoding.muvera(),
    });

    const { vectorsConfig } = makeVectorsConfig(vec);
    const entry = vectorsConfig!.pages;
    expect(entry.vectorIndexType).toBe('hfresh');
    expect(entry.vectorIndexConfig).toMatchObject({
      multivector: { enabled: true, muvera: { enabled: true } },
      rq: { enabled: true, bits: 1 },
    });
  });

  it.each([
    {
      name: 'the builder on a named vector',
      vectors: [
        configure.vectors.selfProvided({
          name: 'a',
          vectorIndexConfig: configure.vectorIndex.hfresh({ maxPostingSizeKb: 96 }),
        }),
      ],
    },
    {
      name: 'the builder on the default vector',
      vectors: configure.vectors.selfProvided({
        vectorIndexConfig: configure.vectorIndex.hfresh({ maxPostingSizeKb: 96 }),
      }),
    },
    {
      name: 'a plain config object',
      vectors: {
        vectorizer: { name: 'none' },
        vectorIndex: { name: 'hfresh', config: { maxPostingSizeKb: 96 } },
      },
    },
    {
      name: 'maxPostingSizeKB from plain JS',
      vectors: {
        vectorizer: { name: 'none' },
        vectorIndex: { name: 'hfresh', config: { maxPostingSizeKB: 96 } },
      },
    },
  ])('should send the HFresh maxPostingSizeKB key from $name', ({ vectors }) => {
    const { vectorsConfig } = makeVectorsConfig(vectors as any);
    const indexConfig = Object.values(vectorsConfig)[0].vectorIndexConfig;
    expect(indexConfig.maxPostingSizeKB).toEqual(96);
    expect(indexConfig).not.toHaveProperty('maxPostingSizeKb');
  });
});

describe('classToCollection', () => {
  const vectorlessClass: WeaviateClass = {
    class: 'Vectorless',
    properties: [{ name: 'title', dataType: ['text'], tokenization: 'word' }],
    invertedIndexConfig: {
      bm25: { b: 0.75, k1: 1.2 },
      cleanupIntervalSeconds: 60,
      stopwords: { preset: 'en' },
    },
    multiTenancyConfig: { enabled: false, autoTenantActivation: false, autoTenantCreation: false },
    replicationConfig: { factor: 1, asyncEnabled: false, deletionStrategy: 'NoAutomatedResolution' },
    shardingConfig: {
      virtualPerPhysical: 128,
      desiredCount: 1,
      actualCount: 1,
      desiredVirtualCount: 128,
      actualVirtualCount: 128,
      key: '_id',
      strategy: 'hash',
      function: 'murmur3',
    },
  };

  const hnswIndexConfig = {
    skip: false,
    cleanupIntervalSeconds: 300,
    maxConnections: 64,
    efConstruction: 128,
    ef: -1,
    dynamicEfMin: 100,
    dynamicEfMax: 500,
    dynamicEfFactor: 8,
    vectorCacheMaxObjects: 1000000000000,
    flatSearchCutoff: 40000,
    distance: 'cosine',
  };

  type VectorFieldsEachOptions = {
    name: string;
    fields: Partial<WeaviateClass>;
    want?: unknown;
    error?: string;
  };
  it.each<VectorFieldsEachOptions>([
    { name: 'no vector fields', fields: {}, want: {} },
    {
      name: "the legacy vectorizer 'none' fields",
      fields: { vectorizer: 'none', vectorIndexType: 'hnsw', vectorIndexConfig: hnswIndexConfig },
      want: {
        default: expect.objectContaining({
          vectorizer: { name: 'none', config: undefined },
          indexType: 'hnsw',
        }),
      },
    },
    {
      name: 'an HFresh multi-vector index',
      fields: {
        vectorConfig: {
          pages: {
            vectorizer: { none: {} },
            vectorIndexType: 'hfresh',
            vectorIndexConfig: {
              distance: 'cosine',
              maxPostingSizeKB: 48,
              searchProbe: 64,
              replicas: 4,
              rq: { enabled: true, bits: 1, rescoreLimit: 350 },
              multivector: {
                enabled: true,
                aggregation: '',
                muvera: { enabled: true, ksim: 4, dprojections: 16, repetitions: 10 },
              },
            },
          },
        },
      },
      want: {
        pages: expect.objectContaining({
          indexType: 'hfresh',
          indexConfig: expect.objectContaining({
            multiVector: {
              aggregation: '',
              encoding: { type: 'muvera', enabled: true, ksim: 4, dprojections: 16, repetitions: 10 },
            },
          }),
        }),
      },
    },
    {
      name: 'a vector index but no vectorizer',
      fields: { vectorIndexType: 'hnsw', vectorIndexConfig: hnswIndexConfig },
      error: 'Vectorizer was not returned by Weaviate',
    },
  ])('should parse the vectorizers of a class with $name', ({ fields, want, error }) => {
    const cls: WeaviateClass = { ...vectorlessClass, ...fields };
    if (error) {
      expect(() => classToCollection(cls)).toThrow(error);
    } else {
      expect(classToCollection(cls).vectorizers).toEqual(want);
    }
  });

  it('should parse the tokenizer user dictionaries of a class', () => {
    const userDicts = [
      {
        tokenizer: 'kagome_ja',
        replacements: [
          { source: 'Weaviate', target: 'We Aviate' },
          { source: '東京スカイツリー', target: '東京 スカイツリー' },
        ],
      },
      { tokenizer: 'kagome_kr', replacements: [{ source: '위비에이트', target: '위비 에이트' }] },
    ];
    const cls: WeaviateClass = {
      ...vectorlessClass,
      invertedIndexConfig: { ...vectorlessClass.invertedIndexConfig, tokenizerUserDict: userDicts },
    };
    expect(classToCollection(cls).invertedIndex.tokenizerUserDict).toEqual(userDicts);
  });

  it.each([
    { name: 'omitted', tokenizerUserDict: undefined },
    { name: 'empty', tokenizerUserDict: [] },
  ])('should parse a $name tokenizerUserDict as undefined', ({ tokenizerUserDict }) => {
    const cls: WeaviateClass = {
      ...vectorlessClass,
      invertedIndexConfig: { ...vectorlessClass.invertedIndexConfig, tokenizerUserDict },
    };
    expect(classToCollection(cls).invertedIndex.tokenizerUserDict).toBeUndefined();
  });

  it.each([undefined, -1, 2.5])('should parse a quantizer with rescoreFactor %s', (rescoreFactor) => {
    const cls: WeaviateClass = {
      ...vectorlessClass,
      vectorConfig: {
        vec: {
          vectorizer: { none: {} },
          vectorIndexType: 'hfresh',
          vectorIndexConfig: {
            distance: 'cosine',
            maxPostingSizeKB: 48,
            searchProbe: 64,
            replicas: 4,
            rq: { enabled: true, bits: 1, rescoreLimit: 350, rescoreFactor },
          },
        },
      },
    };
    const quantizer = (classToCollection(cls).vectorizers.vec.indexConfig as VectorIndexConfigHFresh)
      .quantizer;
    expect(quantizer).toEqual({ type: 'rq', bits: 1, rescoreLimit: 350, rescoreFactor });
  });
});

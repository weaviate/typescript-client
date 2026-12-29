export * from './generative.js';
export * from './reranker.js';
export * from './vectorIndex.js';
export * from './vectorizer.js';

import {
  InvertedIndexConfigUpdate,
  MultiTenancyConfigUpdate,
  ObjectTTLConfigUpdate,
  ReplicationConfigUpdate,
  VectorConfigUpdate,
} from '../../configure/types/index.js';
import {
  WeaviateAsyncReplicationConfig,
  WeaviateDropPropertyIndexName,
  WeaviateIndexStatusResponse,
  WeaviateIndexUpdateResponse,
  WeaviateTokenization,
} from '../../openapi/types.js';
import { GenerativeConfig, GenerativeSearch } from './generative.js';
import { Reranker, RerankerConfig } from './reranker.js';
import { VectorIndexType } from './vectorIndex.js';
import { VectorConfig } from './vectorizer.js';

export type InvertedIndexName = WeaviateDropPropertyIndexName;
export type InvertedIndexTask = WeaviateIndexUpdateResponse;
export type CollectionInvertedIndexes = WeaviateIndexStatusResponse;

export type InvertedIndexUpdate = {
  tokenization?: Tokenization;
  algorithm?: 'blockmax';
};

export type ModuleConfig<N, C = undefined> = {
  name: N;
  config: C;
};

export type StopwordsPreset = 'en' | 'none';

export type Stopwords = {
  preset: StopwordsPreset | string;
  additions: string[];
  removals: string[];
};

export type TextAnalyzerConfig = {
  asciiFold?: boolean | { ignore: string[] };
  stopwordPreset?: StopwordsPreset | string;
};

/** The tokenizers that support a user dictionary. */
export type TokenizerUserDictTokenizer = 'kagome_ja' | 'kagome_kr';

/**
 * One user dictionary entry. `target` is how `source` is split into tokens, with a space between
 * tokens: `{ source: 'Weaviate', target: 'We Aviate' }` yields the tokens `We` and `Aviate`.
 */
export type TokenizerUserDictReplacement = {
  source: string;
  target: string;
};

/** A user dictionary for one Kagome tokenizer of a collection. Requires Weaviate >= 1.34.1. */
export type TokenizerUserDict = {
  tokenizer: TokenizerUserDictTokenizer;
  replacements: TokenizerUserDictReplacement[];
};

export type InvertedIndexConfig = {
  bm25: {
    k1: number;
    b: number;
  };
  cleanupIntervalSeconds: number;
  indexTimestamps: boolean;
  indexPropertyLength: boolean;
  indexNullState: boolean;
  stopwords: Stopwords;
  stopwordPresets?: { [presetName: string]: string[] };
  tokenizerUserDict?: TokenizerUserDict[];
};

export type ObjectTTLConfig = {
  enabled?: boolean;
  defaultTTLSeconds?: number;
  deleteOn?: string;
  filterExpiredObjects?: boolean;
};

export type MultiTenancyConfig = {
  autoTenantActivation: boolean;
  autoTenantCreation: boolean;
  enabled: boolean;
};

export type ReplicationDeletionStrategy =
  | 'DeleteOnConflict'
  | 'NoAutomatedResolution'
  | 'TimeBasedResolution';

export type AsyncReplicationConfig = WeaviateAsyncReplicationConfig;

export type ReplicationConfig = {
  /** @deprecated From v1.38 onwards this setting is determined server-side
   * and should be considered read-only.*/
  asyncEnabled: boolean;
  asyncConfig?: AsyncReplicationConfig;
  deletionStrategy: ReplicationDeletionStrategy;
  factor: number;
};

export type PropertyVectorizerConfig = Record<
  string,
  {
    skip: boolean;
    vectorizePropertyName: boolean;
  }
>;

export type Tokenization = WeaviateTokenization;

export type PropertyConfig = {
  name: string;
  dataType: string;
  description?: string;
  indexInverted: boolean;
  indexFilterable: boolean;
  indexRangeFilters: boolean;
  indexSearchable: boolean;
  nestedProperties?: PropertyConfig[];
  tokenization: Tokenization | string;
  vectorizerConfig?: PropertyVectorizerConfig;
  textAnalyzer?: TextAnalyzerConfig;
};

export type ReferenceConfig = {
  name: string;
  description?: string;
  targetCollections: string[];
};

export type ShardingConfig = {
  virtualPerPhysical: number;
  desiredCount: number;
  actualCount: number;
  desiredVirtualCount: number;
  actualVirtualCount: number;
  key: '_id';
  strategy: 'hash';
  function: 'murmur3';
};

export type CollectionConfig = {
  name: string;
  description?: string;
  generative?: ModuleConfig<GenerativeSearch, GenerativeConfig>;
  invertedIndex: InvertedIndexConfig;
  multiTenancy: MultiTenancyConfig;
  objectTTL: ObjectTTLConfig;
  properties: PropertyConfig[];
  references: ReferenceConfig[];
  replication: ReplicationConfig;
  reranker?: ModuleConfig<Reranker, RerankerConfig>;
  sharding: ShardingConfig;
  vectorizers: VectorConfig;
};

export type PropertyDescriptionsUpdate<T> = T extends undefined
  ? Record<string, string>
  : {
      [Property in keyof T]: string;
    };

export type CollectionConfigUpdate<T> = {
  description?: string;
  propertyDescriptions?: PropertyDescriptionsUpdate<T>;
  generative?: ModuleConfig<GenerativeSearch, GenerativeConfig>;
  invertedIndex?: InvertedIndexConfigUpdate;
  multiTenancy?: MultiTenancyConfigUpdate;
  objectTTL?: ObjectTTLConfigUpdate;
  replication?: ReplicationConfigUpdate;
  reranker?: ModuleConfig<Reranker, RerankerConfig>;
  vectorizers?:
    | VectorConfigUpdate<undefined, VectorIndexType>
    | VectorConfigUpdate<string, VectorIndexType>[];
};

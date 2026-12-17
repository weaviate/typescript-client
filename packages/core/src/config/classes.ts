/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { QuantizerGuards } from '../configure/parsing.js';
import {
  InvertedIndexConfigUpdate,
  MultiTenancyConfigUpdate,
  ObjectTTLConfigUpdate,
  QuantizerConfigUpdate,
  ReplicationConfigUpdate,
  VectorConfigUpdate,
  VectorIndexConfigDynamicUpdate,
  VectorIndexConfigFlatUpdate,
  VectorIndexConfigHFreshUpdate,
  VectorIndexConfigHNSWUpdate,
} from '../configure/types/index.js';
import { WeaviateInvalidInputError } from '../errors.js';
import {
  WeaviateClass,
  WeaviateInvertedIndexConfig,
  WeaviateModuleConfig,
  WeaviateMultiTenancyConfig,
  WeaviateObjectTTLConfig,
  WeaviateReplicationConfig,
  WeaviateVectorIndexConfig,
  WeaviateVectorsConfig,
} from '../openapi/types.js';
import {
  CollectionConfigUpdate,
  GenerativeConfig,
  GenerativeSearch,
  ModuleConfig,
  PropertyDescriptionsUpdate,
  Reranker,
  RerankerConfig,
  VectorIndexConfigDynamic,
  VectorIndexType,
} from './types/index.js';

// Skip undefined keys: the server clears fields missing from an update.
const withoutUndefined = <T extends object>(obj: T): Partial<T> =>
  Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;

const unknownVectorError = (name: string) =>
  new WeaviateInvalidInputError(
    `Vector config with name ${name} does not exist in the existing vector config`
  );

export class MergeWithExisting {
  static schema(current: WeaviateClass, update?: CollectionConfigUpdate<any>): WeaviateClass {
    if (update === undefined) return current;
    if (update.description !== undefined) current.description = update.description;
    if (update.propertyDescriptions !== undefined)
      current.properties = MergeWithExisting.properties(current.properties, update.propertyDescriptions);
    if (update.generative !== undefined)
      current.moduleConfig = MergeWithExisting.generative(current.moduleConfig, update.generative);
    if (update.invertedIndex !== undefined)
      current.invertedIndexConfig = MergeWithExisting.invertedIndex(
        current.invertedIndexConfig,
        update.invertedIndex
      );
    if (update.multiTenancy !== undefined)
      current.multiTenancyConfig = MergeWithExisting.multiTenancy(
        current.multiTenancyConfig,
        update.multiTenancy
      );
    if (update.objectTTL !== undefined) {
      current.objectTtlConfig = MergeWithExisting.objectTTL(current.objectTtlConfig, update.objectTTL);
    }
    if (update.replication !== undefined)
      current.replicationConfig = MergeWithExisting.replication(
        current.replicationConfig!,
        update.replication
      );
    if (update.reranker !== undefined)
      current.moduleConfig = MergeWithExisting.reranker(current.moduleConfig, update.reranker);
    if (update.vectorizers !== undefined) {
      if (Array.isArray(update.vectorizers)) {
        current.vectorConfig = MergeWithExisting.vectors(current.vectorConfig, update.vectorizers);
      } else if (current.vectorConfig !== undefined) {
        const updateVectorizers = {
          ...update.vectorizers,
          name: update.vectorizers.name ?? 'default',
        };
        current.vectorConfig = MergeWithExisting.vectors(current.vectorConfig, [updateVectorizers]);
      } else {
        const name = update.vectorizers.name;
        if (name !== undefined && name !== 'default') throw unknownVectorError(name);
        current.vectorIndexConfig = update.vectorizers?.vectorIndex
          ? update.vectorizers.vectorIndex.name === 'hnsw'
            ? MergeWithExisting.hnsw(current.vectorIndexConfig, update.vectorizers.vectorIndex.config)
            : update.vectorizers.vectorIndex.name === 'hfresh'
            ? MergeWithExisting.hfresh(current.vectorIndexConfig, update.vectorizers.vectorIndex.config)
            : update.vectorizers.vectorIndex.name === 'dynamic'
            ? MergeWithExisting.dynamic(current.vectorIndexConfig, update.vectorizers.vectorIndex.config)
            : MergeWithExisting.flat(current.vectorIndexConfig, update.vectorizers.vectorIndex.config)
          : current.vectorIndexConfig;
      }
    }
    return current;
  }

  static properties(
    current: WeaviateClass['properties'],
    update: PropertyDescriptionsUpdate<any>
  ): WeaviateClass['properties'] {
    if (current === undefined) throw Error('Properties are missing from the class schema.');
    if (current.length === 0) return current;
    return current.map((property) => ({
      ...property,
      description: update[property.name!] ?? property.description,
    }));
  }

  static generative(
    current: WeaviateModuleConfig,
    update: ModuleConfig<GenerativeSearch, GenerativeConfig>
  ): WeaviateModuleConfig {
    if (current === undefined) throw Error('Module config is missing from the class schema.');
    if (update === undefined) return current;
    const generative = update.name === 'generative-azure-openai' ? 'generative-openai' : update.name;
    const old = Object.keys(current).find((key) => key.startsWith('generative-') && key !== update.name);
    if (old !== undefined) {
      delete current[old];
    }
    const currentGenerative = (current[generative] as Record<string, any>) || {};
    current[generative] = {
      ...currentGenerative,
      ...update.config,
    };
    return current;
  }

  static reranker(
    current: WeaviateModuleConfig,
    update: ModuleConfig<Reranker, RerankerConfig>
  ): WeaviateModuleConfig {
    if (current === undefined) throw Error('Module config is missing from the class schema.');
    if (update === undefined) return current;
    const reranker = current[update.name] as Record<string, any>;
    const old = Object.keys(current).find((key) => key.startsWith('reranker-') && key !== update.name);
    if (old !== undefined) {
      delete current[old];
    }
    current[update.name] = {
      ...reranker,
      ...update.config,
    };
    return current;
  }

  static invertedIndex(
    current: WeaviateInvertedIndexConfig,
    update: InvertedIndexConfigUpdate
  ): WeaviateInvertedIndexConfig {
    if (current === undefined) throw Error('Inverted index config is missing from the class schema.');
    if (update === undefined) return current;
    const { bm25, stopwords, ...rest } = update;
    const merged = { ...current, ...withoutUndefined(rest) };
    if (bm25 !== undefined) merged.bm25 = { ...current.bm25!, ...withoutUndefined(bm25) };
    if (stopwords !== undefined) merged.stopwords = { ...current.stopwords!, ...withoutUndefined(stopwords) };
    return merged;
  }

  static objectTTL(current: WeaviateObjectTTLConfig, update: ObjectTTLConfigUpdate): WeaviateObjectTTLConfig {
    if (current === undefined) return update;
    return {
      enabled: update.enabled ?? current.enabled,
      deleteOn: update.deleteOn ?? current.deleteOn,
      defaultTtl: update.defaultTTLSeconds ?? current.defaultTtl,
      filterExpiredObjects: update.filterExpiredObjects ?? current.filterExpiredObjects,
    };
  }
  static multiTenancy(
    current: WeaviateMultiTenancyConfig,
    update: MultiTenancyConfigUpdate
  ): MultiTenancyConfigUpdate {
    if (current === undefined) throw Error('Multi-tenancy config is missing from the class schema.');
    return { ...current, ...withoutUndefined(update) };
  }

  static replication(
    current: WeaviateReplicationConfig,
    update: ReplicationConfigUpdate
  ): WeaviateReplicationConfig {
    if (current === undefined) throw Error('Replication config is missing from the class schema.');
    return { ...current, ...withoutUndefined(update) };
  }

  static vectors(
    current: WeaviateVectorsConfig,
    update: VectorConfigUpdate<string, VectorIndexType>[]
  ): WeaviateVectorsConfig {
    if (current === undefined) throw Error('Vector index config is missing from the class schema.');
    update.forEach((v) => {
      // hasOwn keeps names like __proto__ from resolving to Object.prototype members
      if (!Object.hasOwn(current, v.name)) throw unknownVectorError(v.name);
      const existing = current[v.name];
      current[v.name].vectorIndexConfig = v.vectorIndex
        ? v.vectorIndex.name === 'hnsw'
          ? MergeWithExisting.hnsw(existing.vectorIndexConfig, v.vectorIndex.config)
          : v.vectorIndex.name === 'hfresh'
          ? MergeWithExisting.hfresh(existing.vectorIndexConfig, v.vectorIndex.config)
          : v.vectorIndex.name === 'dynamic'
          ? MergeWithExisting.dynamic(existing.vectorIndexConfig, v.vectorIndex.config)
          : MergeWithExisting.flat(existing.vectorIndexConfig, v.vectorIndex.config)
        : existing.vectorIndexConfig;
    });
    return current;
  }

  static flat(
    current: WeaviateVectorIndexConfig,
    update: VectorIndexConfigFlatUpdate
  ): WeaviateVectorIndexConfig {
    if (
      (QuantizerGuards.isPQUpdate(update.quantizer) && (current?.bq as any).enabled) ||
      (QuantizerGuards.isBQUpdate(update.quantizer) && (current?.pq as any).enabled)
    )
      throw Error(`Cannot update the quantizer type of an enabled vector index.`);
    const { quantizer, ...rest } = update;
    const merged: WeaviateVectorIndexConfig = { ...current, ...withoutUndefined(rest) };
    if (QuantizerGuards.isBQUpdate(quantizer)) {
      const { type, ...quant } = quantizer;
      merged.bq = { ...current!.bq!, ...withoutUndefined(quant), enabled: true };
    }
    if (QuantizerGuards.isRQUpdate(quantizer)) {
      const { type, ...quant } = quantizer;
      merged.rq = { ...current!.rq!, ...withoutUndefined(quant), enabled: true };
    }
    return merged;
  }

  static hfresh(
    current: WeaviateVectorIndexConfig,
    update: VectorIndexConfigHFreshUpdate
  ): WeaviateVectorIndexConfig {
    MergeWithExisting.assertQuantizerTypeUnchanged(current, update.quantizer);
    const { quantizer, maxPostingSizeKb, ...rest } = update;
    const merged: WeaviateVectorIndexConfig = {
      ...current,
      ...withoutUndefined(rest),
      ...withoutUndefined({ maxPostingSizeKB: maxPostingSizeKb }),
    };
    if (QuantizerGuards.isRQUpdate(quantizer)) {
      const { type, ...quant } = quantizer;
      merged.rq = { ...current!.rq!, ...withoutUndefined(quant), enabled: true };
    }
    return merged;
  }

  static dynamic(
    current: WeaviateVectorIndexConfig,
    update: VectorIndexConfigDynamicUpdate
  ): WeaviateVectorIndexConfig {
    if (!current) {
      return update;
    }
    current as VectorIndexConfigDynamic;
    const { hnsw, flat, ...rest } = update;
    const merged: WeaviateVectorIndexConfig = { ...current, ...withoutUndefined(rest) };
    if (hnsw) {
      merged.hnsw = MergeWithExisting.hnsw((current as VectorIndexConfigDynamic).hnsw, hnsw);
    }
    if (flat) {
      merged.flat = MergeWithExisting.flat((current as VectorIndexConfigDynamic).flat, flat);
    }
    return merged;
  }

  static hnsw(
    current: WeaviateVectorIndexConfig,
    update: VectorIndexConfigHNSWUpdate
  ): WeaviateVectorIndexConfig {
    MergeWithExisting.assertQuantizerTypeUnchanged(current, update.quantizer);
    const { quantizer, ...rest } = update;
    const merged: WeaviateVectorIndexConfig = { ...current, ...withoutUndefined(rest) };
    if (QuantizerGuards.isBQUpdate(quantizer)) {
      const { type, ...quant } = quantizer;
      merged.bq = { ...current!.bq!, ...withoutUndefined(quant), enabled: true };
    }
    if (QuantizerGuards.isPQUpdate(quantizer)) {
      const { type, encoder, ...quant } = quantizer;
      // Merge the encoder field by field so an update that omits it keeps the stored one.
      const encoderUpdate = withoutUndefined(encoder ?? {});
      const currentEncoder = (current?.pq as any)?.encoder;
      merged.pq = {
        ...current!.pq!,
        ...withoutUndefined(quant),
        ...(currentEncoder || Object.keys(encoderUpdate).length > 0
          ? { encoder: { ...currentEncoder, ...encoderUpdate } }
          : {}),
        enabled: true,
      };
    }
    if (QuantizerGuards.isSQUpdate(quantizer)) {
      const { type, ...quant } = quantizer;
      merged.sq = { ...current!.sq!, ...withoutUndefined(quant), enabled: true };
    }
    if (QuantizerGuards.isRQUpdate(quantizer)) {
      const { type, ...quant } = quantizer;
      merged.rq = { ...current!.rq!, ...withoutUndefined(quant), enabled: true };
    }
    return merged;
  }

  private static assertQuantizerTypeUnchanged(
    current: WeaviateVectorIndexConfig,
    update?: QuantizerConfigUpdate
  ): void {
    const hasOtherQuantizerAlready = (quantizer: string) =>
      ['pq', 'bq', 'sq', 'rq'].some(
        (q) => q !== quantizer && (current?.[q as keyof WeaviateVectorIndexConfig] as any)?.enabled
      );
    if (
      (QuantizerGuards.isBQUpdate(update) && hasOtherQuantizerAlready('bq')) ||
      (QuantizerGuards.isPQUpdate(update) && hasOtherQuantizerAlready('pq')) ||
      (QuantizerGuards.isSQUpdate(update) && hasOtherQuantizerAlready('sq')) ||
      (QuantizerGuards.isRQUpdate(update) && hasOtherQuantizerAlready('rq'))
    ) {
      throw new WeaviateInvalidInputError(`Cannot update the quantizer type of an enabled vector index.`);
    }
  }
}

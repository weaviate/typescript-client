import collection, { Collection } from './collection/index.js';
import { classToCollection, makeVectorsConfig, resolveProperty, resolveReference } from './config/utils.js';
import Connection from './connection/grpc.js';
import { WeaviateClass, WeaviateObjectTTLConfig } from './openapi/types.js';
import {
  CollectionConfig,
  GenerativeConfig,
  GenerativeSearch,
  InvertedIndexConfigCreate,
  ModuleConfig,
  MultiTenancyConfigCreate,
  ObjectTTLConfigCreate,
  Properties,
  PropertyConfigCreate,
  ReferenceConfigCreate,
  ReplicationConfigCreate,
  Reranker,
  RerankerConfig,
  ShardingConfigCreate,
  VectorizersConfigCreate,
  Vectors,
} from './types/index.js';
import { ToBase64FromMedia } from './utils/base64.js';
import { DbVersionSupport } from './utils/dbVersion.js';
import ClassExists from './v2/schema/classExists.js';
import { ClassCreator, ClassDeleter, ClassGetter, SchemaGetter } from './v2/schema/index.js';

/**
 * All the options available when creating a new collection.
 *
 * Inspect [the docs](https://weaviate.io/developers/weaviate/configuration) for more information on the
 * different configuration options and how they affect the behavior of your collection.
 */
export type CollectionConfigCreate<TProperties = undefined, N = string, TVectors = undefined> = {
  /** The name of the collection. */
  name: N;
  /** The description of the collection. */
  description?: string;
  /** The configuration for Weaviate's generative capabilities. */
  generative?: ModuleConfig<GenerativeSearch, GenerativeConfig>;
  /** The configuration for Weaviate's inverted index. */
  invertedIndex?: InvertedIndexConfigCreate;
  /** The configuration for object TTL. */
  objectTTL?: ObjectTTLConfigCreate;
  /** The configuration for Weaviate's multi-tenancy capabilities. */
  multiTenancy?: MultiTenancyConfigCreate;
  /** The properties of the objects in the collection. */
  properties?: PropertyConfigCreate<TProperties>[];
  /** The references of the objects in the collection. */
  references?: ReferenceConfigCreate<TProperties>[];
  /** The configuration for Weaviate's replication strategy. Is mutually exclusive with `sharding`. */
  replication?: ReplicationConfigCreate;
  /** The configuration for Weaviate's reranking capabilities. */
  reranker?: ModuleConfig<Reranker, RerankerConfig>;
  /** The configuration for Weaviate's sharding strategy. Is mutually exclusive with `replication`. */
  sharding?: ShardingConfigCreate;
  /** The configuration for Weaviate's vectorizer(s) capabilities. */
  vectorizers?: VectorizersConfigCreate<TProperties, TVectors>;
};

const collections = (
  connection: Connection,
  dbVersionSupport: DbVersionSupport,
  isGrpcWeb: boolean,
  toBase64FromMedia: ToBase64FromMedia
) => {
  const listAll = () =>
    new SchemaGetter(connection)
      .do()
      .then((schema) =>
        schema.classes ? (schema.classes as WeaviateClass[]).map(classToCollection<any>) : []
      );
  const deleteCollection = (name: string) => new ClassDeleter(connection).withClassName(name).do();
  return {
    create: async function <
      TProperties extends Properties | undefined = undefined,
      TName = string,
      TVectors extends Vectors | undefined = undefined
    >(config: CollectionConfigCreate<TProperties, TName, TVectors>) {
      const { name, invertedIndex, multiTenancy, objectTTL, replication, sharding, ...rest } = config;

      const moduleConfig: any = {};
      if (config.generative) {
        const generative =
          config.generative.name === 'generative-azure-openai' ? 'generative-openai' : config.generative.name;
        moduleConfig[generative] = config.generative.config ? config.generative.config : {};
      }
      if (config.reranker) {
        moduleConfig[config.reranker.name] = config.reranker.config ? config.reranker.config : {};
      }

      let objectTtlConfig: WeaviateObjectTTLConfig | undefined;
      if (objectTTL) {
        objectTtlConfig = {
          enabled: objectTTL.enabled,
          deleteOn: objectTTL.deleteOn,
          defaultTtl: objectTTL.defaultTTLSeconds,
          filterExpiredObjects: objectTTL.filterExpiredObjects,
        };
      }

      const schema: any = {
        ...rest,
        class: name,
        invertedIndexConfig: invertedIndex,
        moduleConfig: moduleConfig,
        multiTenancyConfig: multiTenancy,
        objectTtlConfig: objectTtlConfig,
        replicationConfig: replication,
        shardingConfig: sharding,
      };

      const { vectorsConfig, vectorizers } = config.vectorizers
        ? makeVectorsConfig(config.vectorizers)
        : { vectorsConfig: undefined, vectorizers: [] };
      const { supports: serverAppliesDevaultVIT } =
        await dbVersionSupport.supportsServerSideDefaultVectorIndexType();
      if (!serverAppliesDevaultVIT && vectorsConfig) {
        for (const v of Object.values(vectorsConfig)) {
          if (!(v as any).vectorIndexType) (v as any).vectorIndexType = 'hnsw';
        }
      }
      schema.vectorConfig = vectorsConfig;

      const properties = config.properties
        ? config.properties.map((prop) => resolveProperty<TProperties>(prop as any, vectorizers))
        : [];
      const references = config.references ? config.references.map(resolveReference<TProperties>) : [];
      schema.properties = [...properties, ...references];

      await new ClassCreator(connection).withClass(schema).do();
      return collection<TProperties, TName, TVectors>(
        connection,
        name,
        dbVersionSupport,
        isGrpcWeb,
        toBase64FromMedia
      );
    },
    createFromSchema: async function (config: WeaviateClass) {
      const { class: name } = await new ClassCreator(connection).withClass(config).do();
      return collection<Properties, string, undefined>(
        connection,
        name as string,
        dbVersionSupport,
        isGrpcWeb,
        toBase64FromMedia
      );
    },
    createFromJson: async (schemaJson: WeaviateClass) => {
      const { class: name } = await connection.postReturn<any, WeaviateClass>('/schema', schemaJson);
      return collection<Properties, string, undefined>(
        connection,
        name as string,
        dbVersionSupport,
        isGrpcWeb,
        toBase64FromMedia
      );
    },
    delete: deleteCollection,
    deleteAll: () => listAll().then((configs) => Promise.all(configs?.map((c) => deleteCollection(c.name)))),
    exists: (name: string) => new ClassExists(connection).withClassName(name).do(),
    export: <TProperties>(name: string) =>
      new ClassGetter(connection)
        .withClassName(name)
        .do()
        .then(classToCollection<TProperties>),
    exportToJson: (name: string) => connection.get<WeaviateClass>(`/schema/${name}`, true),
    listAll: listAll,
    get: <
      TProperties extends Properties | undefined = undefined,
      TVectors extends Vectors | undefined = undefined,
      TName extends string = string
    >(
      name: TName
    ) =>
      collection<TProperties, TName, TVectors>(
        connection,
        name,
        dbVersionSupport,
        isGrpcWeb,
        toBase64FromMedia
      ),
    use: <
      TProperties extends Properties | undefined = undefined,
      TName extends string = string,
      TVectors extends Vectors | undefined = undefined
    >(
      name: TName
    ) =>
      collection<TProperties, TName, TVectors>(
        connection,
        name,
        dbVersionSupport,
        isGrpcWeb,
        toBase64FromMedia
      ),
  };
};

export interface Collections {
  create<
    TProperties extends Properties | undefined = undefined,
    TName = string,
    TVectors extends Vectors | undefined = undefined
  >(
    config: CollectionConfigCreate<TProperties, TName, TVectors>
  ): Promise<Collection<TProperties, TName, TVectors>>;
  createFromSchema(config: WeaviateClass): Promise<Collection<Properties, string, undefined>>;
  createFromJson(schemaJson: WeaviateClass): Promise<Collection<Properties, string, undefined>>;
  delete(collection: string): Promise<void>;
  deleteAll(): Promise<void[]>;
  exists(name: string): Promise<boolean>;
  export(name: string): Promise<CollectionConfig>;
  exportToJson(name: string): Promise<WeaviateClass>;
  get<
    TProperties extends Properties | undefined = undefined,
    TName extends string = string,
    TVectors extends Vectors | undefined = undefined
  >(
    name: TName
  ): Collection<TProperties, TName, TVectors>;
  listAll(): Promise<CollectionConfig[]>;
  use<
    TProperties extends Properties | undefined = undefined,
    TName extends string = string,
    TVectors extends Vectors | undefined = undefined
  >(
    name: TName
  ): Collection<TProperties, TName, TVectors>;
  /** @deprecated order of generics mistakenly defined and should not be used.
   *
   * Supply them in the intended properties-first order instead: TProperties, TName, and TVectors.
   */
  use<
    TName extends string = string,
    TProperties extends Properties | undefined = undefined,
    TVectors extends Vectors | undefined = undefined
  >(
    name: TName
  ): Collection<TProperties, TName, TVectors>;
}

export default collections;
export * from './aggregate/index.js';
export * from './backup/index.js';
export * from './cluster/index.js';
export * from './collection/index.js';
export * from './config/index.js';
export * from './configure/index.js';
export * from './data/index.js';
export * from './filters/index.js';
export * from './generate/index.js';
export * from './iterator/index.js';
export { WeaviateClass } from './openapi/types.js';
export * from './query/index.js';
export * from './references/index.js';
export * from './sort/index.js';
export * from './tenants/index.js';
export * from './types/index.js';
export * from './vectors/multiTargetVector.js';

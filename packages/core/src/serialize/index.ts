import { v4 as uuidv4 } from 'uuid';
import { WhereFilter } from '../openapi/types.js';
import {
  BM25,
  CombinationMethod,
  Hybrid,
  Hybrid_FusionType,
  NearAudioSearch,
  NearDepthSearch,
  NearIMUSearch,
  NearImageSearch,
  NearObject,
  NearTextSearch,
  NearTextSearch_Move,
  NearThermalSearch,
  NearVector,
  NearVideoSearch,
  SearchOperatorOptions,
  SearchOperatorOptions_Operator,
  Selection,
  Selection_MMR,
  Targets,
  VectorForTarget,
  WeightsForTarget,
} from '../proto/v1/base_search.js';
import {
  BatchObject as BatchObjectGRPC,
  BatchObject_MultiTargetRefProps,
  BatchObject_Properties,
  BatchObject_SingleTargetRefProps,
  BatchReference as BatchReferenceGRPC,
} from '../proto/v1/batch.js';
import {
  GenerativeProvider,
  GenerativeSearch,
  GenerativeSearch_Grouped,
  GenerativeSearch_Single,
} from '../proto/v1/generative.js';
import {
  Boost as BoostGRPC,
  Boost_Condition,
  Boost_DecayCurve,
  Boost_NumericDecayFunction,
  Boost_PropertyValueFunction,
  Boost_PropertyValueModifier,
  Boost_TimeDecayFunction,
  GroupBy,
  MetadataRequest,
  ObjectPropertiesRequest,
  PropertiesRequest,
  Rerank,
  SortBy as SortByGrpc,
} from '../proto/v1/search_get.js';

import {
  AggregateBaseOptions,
  AggregateHybridOptions,
  AggregateNearOptions,
  DiversityConfig,
  DiversityGuards,
  GenerativeConfigRuntime,
  GroupByAggregate,
  GroupedTask,
  MultiTargetVectorJoin,
  PrimitiveKeys,
  PropertiesMetrics,
  SinglePrompt,
} from '../collections.js';
import {
  WeaviateInvalidInputError,
  WeaviateSerializationError,
  WeaviateUnsupportedFeatureError,
} from '../errors.js';
import { FilterId } from '../filters/classes.js';
import { FilterValue, Filters } from '../filters/index.js';
import {
  FilterValueType,
  GeoRangeFilter,
  PrimitiveFilterValueType,
  PrimitiveListFilterValueType,
} from '../filters/types.js';
import {
  AggregateFetchArgs,
  AggregateHybridArgs,
  AggregateNearImageArgs,
  AggregateNearObjectArgs,
  AggregateNearTextArgs,
  AggregateNearVectorArgs,
} from '../grpc/aggregator.js';
import {
  BaseSearchArgs,
  SearchBm25Args,
  SearchFetchArgs,
  SearchHybridArgs,
  SearchNearAudioArgs,
  SearchNearDepthArgs,
  SearchNearIMUArgs,
  SearchNearImageArgs,
  SearchNearObjectArgs,
  SearchNearTextArgs,
  SearchNearThermalArgs,
  SearchNearVectorArgs,
  SearchNearVideoArgs,
} from '../grpc/searcher.js';
import {
  AggregateRequest_Aggregation,
  AggregateRequest_Aggregation_Boolean,
  AggregateRequest_Aggregation_DateMessage,
  AggregateRequest_Aggregation_Integer,
  AggregateRequest_Aggregation_Number,
  AggregateRequest_Aggregation_Text,
  AggregateRequest_GroupBy,
} from '../proto/v1/aggregate.js';
import {
  BooleanArrayProperties,
  FilterTarget,
  Filters as FiltersGRPC,
  Filters_Operator,
  IntArrayProperties,
  NumberArrayProperties,
  ObjectArrayProperties,
  ObjectProperties,
  ObjectPropertiesValue,
  TextArray,
  TextArrayProperties,
  Vectors,
  Vectors as VectorsGrpc,
  Vectors_VectorType,
} from '../proto/v1/base.js';
import {
  BaseHybridOptions,
  BaseNearOptions,
  Bm25OperatorOptions,
  Bm25Options,
  Bm25QueryProperty,
  Bm25SearchOptions,
  FetchObjectByIdOptions,
  FetchObjectsOptions,
  GroupByBm25Options,
  GroupByHybridOptions,
  GroupByNearOptions,
  HybridNearTextSubSearch,
  HybridNearVectorSubSearch,
  HybridOptions,
  HybridSearchOptions,
  ListOfVectors,
  MultiVectorType,
  NearOptions,
  NearTextOptions,
  NearVectorInputType,
  PrimitiveVectorType,
  SearchOptions,
  SingleVectorType,
  TargetVectorInputType,
} from '../query/types.js';
import {
  ArrayInputGuards,
  Diversity,
  NearVectorInputGuards,
  TargetVectorInputGuards,
} from '../query/utils.js';
import { ReferenceGuards } from '../references/classes.js';
import { Beacon } from '../references/index.js';
import { uuidToBeacon } from '../references/utils.js';
import { TenantBC, TenantCreate, TenantUpdate } from '../tenants/types.js';
import {
  BatchObject,
  BatchObjects,
  BatchReference,
  BoostOptions,
  Curve,
  DataObject,
  GenerateOptions,
  GeoCoordinate,
  GroupByOptions,
  MetadataKeys,
  Modifier,
  NestedProperties,
  NonReferenceInputs,
  NumericDecay,
  PhoneNumberInput,
  PropertyValue,
  QueryMetadata,
  QueryNested,
  QueryProperty,
  QueryReference,
  ReferenceInput,
  RerankOptions,
  SortBy,
  TimeDecay,
  WeaviateField,
} from '../types/index.js';
import { ToBase64FromMedia } from '../utils/base64.js';
import { yieldToEventLoop } from '../utils/yield.js';

class FilterGuards {
  static isFilters = (
    argument?: Filters | PrimitiveFilterValueType | PrimitiveListFilterValueType
  ): argument is Filters => {
    return argument instanceof Filters;
  };

  static isText = (argument?: FilterValueType): argument is string => {
    return typeof argument === 'string';
  };

  static isTextArray = (argument?: FilterValueType): argument is string[] => {
    return (
      argument instanceof Array &&
      (argument as Array<FilterValueType>).every((arg) => typeof arg === 'string')
    );
  };

  static isInt = (argument?: FilterValueType): argument is number => {
    return typeof argument === 'number' && Number.isInteger(argument);
  };

  static isIntArray = (argument?: FilterValueType): argument is number[] => {
    return (
      argument instanceof Array &&
      (argument as Array<FilterValueType>).every((arg) => typeof arg === 'number' && Number.isInteger(arg))
    );
  };

  static isFloat = (argument?: FilterValueType): argument is number => {
    return typeof argument === 'number' && !Number.isInteger(argument);
  };

  static isFloatArray = (argument?: FilterValueType): argument is number[] => {
    return (
      argument instanceof Array &&
      (argument as Array<FilterValueType>).every((arg) => typeof arg === 'number' && !Number.isInteger(arg))
    );
  };

  static isBoolean = (argument?: FilterValueType): argument is boolean => {
    return typeof argument === 'boolean';
  };

  static isBooleanArray = (argument?: FilterValueType): argument is boolean[] => {
    return (
      argument instanceof Array &&
      (argument as Array<FilterValueType>).every((arg) => typeof arg === 'boolean')
    );
  };

  static isDate = (argument?: FilterValueType): argument is Date => {
    return argument instanceof Date;
  };

  static isDateArray = (argument?: FilterValueType): argument is Date[] => {
    return (
      argument instanceof Array && (argument as Array<FilterValueType>).every((arg) => arg instanceof Date)
    );
  };

  static isGeoRange = (argument?: FilterValueType): argument is GeoRangeFilter => {
    if (argument === undefined) {
      return false;
    }
    const arg = argument as GeoRangeFilter;
    return arg.latitude !== undefined && arg.longitude !== undefined && arg.distance !== undefined;
  };
}

export class DataGuards {
  static isText = (argument?: WeaviateField): argument is string => {
    return typeof argument === 'string';
  };

  static isTextArray = (argument?: WeaviateField): argument is string[] => {
    return (
      argument instanceof Array &&
      argument.length > 0 &&
      (argument as Array<FilterValueType>).every(DataGuards.isText)
    );
  };

  static isInt = (argument?: WeaviateField): argument is number => {
    return (
      typeof argument === 'number' &&
      Number.isInteger(argument) &&
      !Number.isNaN(argument) &&
      Number.isFinite(argument)
    );
  };

  static isIntArray = (argument?: WeaviateField): argument is number[] => {
    return (
      argument instanceof Array &&
      argument.length > 0 &&
      (argument as Array<FilterValueType>).every(DataGuards.isInt)
    );
  };

  static isFloat = (argument?: WeaviateField): argument is number => {
    return (
      typeof argument === 'number' &&
      !Number.isInteger(argument) &&
      !Number.isNaN(argument) &&
      Number.isFinite(argument)
    );
  };

  static isFloatArray = (argument?: WeaviateField): argument is number[] => {
    return (
      argument instanceof Array &&
      argument.length > 0 &&
      (argument as Array<FilterValueType>).every(DataGuards.isFloat)
    );
  };

  static isBoolean = (argument?: WeaviateField): argument is boolean => {
    return typeof argument === 'boolean';
  };

  static isBooleanArray = (argument?: WeaviateField): argument is boolean[] => {
    return (
      argument instanceof Array &&
      argument.length > 0 &&
      (argument as Array<FilterValueType>).every(DataGuards.isBoolean)
    );
  };

  static isDate = (argument?: WeaviateField): argument is Date => {
    return argument instanceof Date;
  };

  static isDateArray = (argument?: WeaviateField): argument is Date[] => {
    return (
      argument instanceof Array &&
      argument.length > 0 &&
      (argument as Array<FilterValueType>).every(DataGuards.isDate)
    );
  };

  static isGeoCoordinate = (argument?: WeaviateField): argument is GeoCoordinate => {
    return (
      argument instanceof Object &&
      (argument as GeoCoordinate).latitude !== undefined &&
      (argument as GeoCoordinate).longitude !== undefined &&
      Object.keys(argument).length === 2
    );
  };

  static isPhoneNumber = (argument?: WeaviateField): argument is PhoneNumberInput => {
    return (
      argument instanceof Object &&
      (argument as PhoneNumberInput).number !== undefined &&
      (Object.keys(argument).length === 1 ||
        (Object.keys(argument).length === 2 && (argument as PhoneNumberInput).defaultCountry !== undefined))
    );
  };

  static isNested = (argument?: WeaviateField): argument is NestedProperties => {
    return (
      argument instanceof Object &&
      !(argument instanceof Array) &&
      !DataGuards.isDate(argument) &&
      !DataGuards.isGeoCoordinate(argument) &&
      !DataGuards.isPhoneNumber(argument)
    );
  };

  static isNestedArray = (argument?: WeaviateField): argument is NestedProperties[] => {
    return (
      argument instanceof Array &&
      argument.length > 0 &&
      (argument as Array<FilterValueType>).every(DataGuards.isNested)
    );
  };

  static isEmptyArray = (argument?: WeaviateField): argument is [] => {
    return argument instanceof Array && argument.length === 0;
  };

  static isDataObject = <T>(obj: DataObject<T> | NonReferenceInputs<T>): obj is DataObject<T> => {
    return (
      (obj as DataObject<T>).id !== undefined ||
      (obj as DataObject<T>).properties !== undefined ||
      (obj as DataObject<T>).references !== undefined ||
      (obj as DataObject<T>).vectors !== undefined
    );
  };
}

export class MetadataGuards {
  static isKeys = (argument?: QueryMetadata): argument is MetadataKeys => {
    return argument instanceof Array && argument.length > 0;
  };

  static isAll = (argument?: QueryMetadata) => {
    return (
      argument === 'all' || (argument instanceof Array && argument.length === 1 && argument[0] === 'all')
    );
  };

  static isAllAndQueryProfile = (argument?: QueryMetadata) => {
    return (
      argument instanceof Array &&
      argument.length === 2 &&
      argument.includes('all') &&
      argument.includes('queryProfile')
    );
  };

  static isUndefined = (argument?: QueryMetadata): argument is undefined => {
    return argument === undefined;
  };
}

class Aggregate {
  private static aggregations = (returnMetrics?: PropertiesMetrics<any>): AggregateRequest_Aggregation[] => {
    if (returnMetrics === undefined) {
      return [];
    }
    if (!Array.isArray(returnMetrics)) {
      returnMetrics = [returnMetrics];
    }
    return returnMetrics.map((metric) =>
      AggregateRequest_Aggregation.fromPartial({
        property: metric.propertyName,
        boolean:
          metric.kind === 'boolean' ? AggregateRequest_Aggregation_Boolean.fromPartial(metric) : undefined,
        date:
          metric.kind === 'date' ? AggregateRequest_Aggregation_DateMessage.fromPartial(metric) : undefined,
        int: metric.kind === 'integer' ? AggregateRequest_Aggregation_Integer.fromPartial(metric) : undefined,
        number:
          metric.kind === 'number' ? AggregateRequest_Aggregation_Number.fromPartial(metric) : undefined,
        text:
          metric.kind === 'text'
            ? AggregateRequest_Aggregation_Text.fromPartial({
                count: metric.count,
                topOccurencesLimit: metric.minOccurrences,
                topOccurences: metric.topOccurrences != undefined,
              })
            : undefined,
      })
    );
  };

  private static common = (opts?: AggregateBaseOptions<PropertiesMetrics<any>>) => {
    return {
      filters: opts?.filters ? Serialize.filtersGRPC(opts.filters) : undefined,
      aggregations: Aggregate.aggregations(opts?.returnMetrics),
    };
  };

  public static groupBy = <T>(groupBy?: GroupByAggregate<T>): AggregateRequest_GroupBy => {
    return AggregateRequest_GroupBy.fromPartial({
      property: groupBy?.property,
    });
  };

  public static hybrid = async <V>(
    query: string,
    opts?: AggregateHybridOptions<any, PropertiesMetrics<any>, V>
  ): Promise<AggregateHybridArgs> => {
    return {
      ...Aggregate.common(opts),
      objectLimit: opts?.objectLimit,
      hybrid: await Serialize.hybridSearch({
        query: query,
        supportsVectors: true,
        ...opts,
      }),
    };
  };

  public static nearImage = <V>(
    image: string,
    opts?: AggregateNearOptions<PropertiesMetrics<any>, V>
  ): AggregateNearImageArgs => {
    return {
      ...Aggregate.common(opts),
      objectLimit: opts?.objectLimit,
      nearImage: Serialize.nearImageSearch({
        image,
        ...opts,
      }),
    };
  };

  public static nearObject = <V>(
    id: string,
    opts?: AggregateNearOptions<PropertiesMetrics<any>, V>
  ): AggregateNearObjectArgs => {
    return {
      ...Aggregate.common(opts),
      objectLimit: opts?.objectLimit,
      nearObject: Serialize.nearObjectSearch({
        id,
        ...opts,
      }),
    };
  };

  public static nearText = <V>(
    query: string | string[],
    opts?: AggregateNearOptions<PropertiesMetrics<any>, V>
  ): AggregateNearTextArgs => {
    return {
      ...Aggregate.common(opts),
      objectLimit: opts?.objectLimit,
      nearText: Serialize.nearTextSearch({
        query,
        ...opts,
      }),
    };
  };

  public static nearVector = async <V>(
    vector: NearVectorInputType,
    opts?: AggregateNearOptions<PropertiesMetrics<any>, V>
  ): Promise<AggregateNearVectorArgs> => {
    return {
      ...Aggregate.common(opts),
      objectLimit: opts?.objectLimit,
      nearVector: await Serialize.nearVectorSearch({
        vector,
        supportsVectors: true,
        ...opts,
      }),
    };
  };

  public static overAll = (opts?: AggregateBaseOptions<PropertiesMetrics<any>>): AggregateFetchArgs =>
    Aggregate.common(opts);
}

class Search {
  private static queryProperties = <T>(
    properties?: QueryProperty<T>[],
    references?: QueryReference<T>[]
  ): PropertiesRequest => {
    const nonRefProperties = properties?.filter((property) => typeof property === 'string') as
      | string[]
      | undefined;
    const refProperties = references;
    const objectProperties = properties?.filter((property) => typeof property === 'object') as unknown as
      | QueryNested<T>[]
      | undefined;

    const resolveObjectProperty = (property: QueryNested<T>): ObjectPropertiesRequest => {
      const objProps = property.properties.filter((property) => typeof property !== 'string') as unknown; // cannot get types to work currently :(
      return {
        propName: property.name,
        primitiveProperties: property.properties.filter(
          (property) => typeof property === 'string'
        ) as string[],
        objectProperties: (objProps as QueryNested<T>[]).map(resolveObjectProperty),
      };
    };

    return {
      nonRefProperties: nonRefProperties === undefined ? [] : nonRefProperties,
      returnAllNonrefProperties: nonRefProperties === undefined,
      refProperties: refProperties
        ? refProperties.map((property) => {
            return {
              referenceProperty: property.linkOn,
              properties: Search.queryProperties(property.returnProperties as any),
              metadata: Search.metadata(property.includeVector, property.returnMetadata),
              targetCollection: property.targetCollection ? property.targetCollection : '',
            };
          })
        : [],
      objectProperties: objectProperties
        ? objectProperties.map((property) => {
            const objProps = property.properties.filter(
              (property) => typeof property !== 'string'
            ) as unknown; // cannot get types to work currently :(
            return {
              propName: property.name,
              primitiveProperties: property.properties.filter(
                (property) => typeof property === 'string'
              ) as string[],
              objectProperties: (objProps as QueryNested<T>[]).map(resolveObjectProperty),
            };
          })
        : [],
    };
  };

  private static metadata = <I>(includeVector?: I, metadata?: QueryMetadata): MetadataRequest => {
    const out: any = {
      uuid: true,
      vector: typeof includeVector === 'boolean' ? includeVector : false,
      vectors: Array.isArray(includeVector) ? includeVector : [],
    };

    if (MetadataGuards.isUndefined(metadata)) {
      return MetadataRequest.fromPartial(out);
    }

    const all = {
      creationTimeUnix: true,
      lastUpdateTimeUnix: true,
      distance: true,
      certainty: true,
      score: true,
      explainScore: true,
      isConsistent: true,
    };

    if (MetadataGuards.isAll(metadata)) {
      return {
        ...out,
        ...all,
        queryProfile: false,
      };
    }
    if (MetadataGuards.isAllAndQueryProfile(metadata)) {
      return {
        ...out,
        ...all,
        queryProfile: true,
      };
    }

    if (!MetadataGuards.isKeys(metadata)) {
      throw new WeaviateInvalidInputError(`Invalid returnMetadata argument: ${metadata}.`);
    }

    metadata?.forEach((key) => {
      let weaviateKey: string;
      if (key === 'creationTime') {
        weaviateKey = 'creationTimeUnix';
      } else if (key === 'updateTime') {
        weaviateKey = 'lastUpdateTimeUnix';
      } else {
        weaviateKey = key;
      }
      out[weaviateKey] = true;
    });
    return MetadataRequest.fromPartial(out);
  };

  private static sortBy = (sort: SortBy[]): SortByGrpc[] => {
    return sort.map((sort) => {
      return {
        ascending: !!sort.ascending,
        path: [sort.property],
      };
    });
  };

  private static rerank = <T>(rerank: RerankOptions<T>): Rerank => {
    return Rerank.fromPartial({
      property: rerank.property as string,
      query: rerank.query,
    });
  };

  public static selection = (diversity?: DiversityConfig): Selection | undefined => {
    if (DiversityGuards.isMMR(diversity)) {
      return {
        mmr: Selection_MMR.fromPartial({
          balance: diversity.balance,
          limit: diversity.limit,
          minDistance: diversity.minDistance,
        }),
      };
    }
    return undefined;
  };

  public static groupBy = <T>(groupBy?: GroupByOptions<T>): GroupBy => {
    return GroupBy.fromPartial({
      path: groupBy?.property ? [groupBy.property as string] : undefined,
      numberOfGroups: groupBy?.numberOfGroups,
      objectsPerGroup: groupBy?.objectsPerGroup,
    });
  };

  public static isGroupBy = <T>(args: any): args is T => {
    if (args === undefined) return false;
    return args.groupBy !== undefined;
  };

  private static common = <T, V, I>(args?: SearchOptions<T, I>): BaseSearchArgs => {
    const out: BaseSearchArgs = {
      autocut: args?.autoLimit,
      limit: args?.limit,
      offset: args?.offset,
      filters: args?.filters ? Serialize.filtersGRPC(args.filters) : undefined,
      boost: args?.boost ? Serialize.boostGRPC(args.boost) : undefined,
      properties:
        args?.returnProperties || args?.returnReferences
          ? Search.queryProperties(args.returnProperties, args.returnReferences)
          : undefined,
      metadata: Search.metadata(args?.includeVector, args?.returnMetadata),
    };
    if (args?.rerank) {
      out.rerank = Search.rerank(args.rerank);
    }
    return out;
  };

  public static bm25 = <T, V>(query: string, opts?: Bm25Options<T, V>): SearchBm25Args => {
    return {
      ...Search.common(opts),
      bm25Search: Serialize.bm25Search({ query, ...opts }),
      groupBy: Search.isGroupBy<GroupByBm25Options<T, V>>(opts) ? Search.groupBy(opts.groupBy) : undefined,
    };
  };

  public static fetchObjects = <T, V>(args?: FetchObjectsOptions<T, V>): SearchFetchArgs => {
    return {
      ...Search.common(args),
      after: args?.after,
      sortBy: args?.sort ? Search.sortBy(args.sort.sorts) : undefined,
    };
  };

  public static fetchObjectById = <T, V>(
    args: { id: string } & FetchObjectByIdOptions<T, V>
  ): SearchFetchArgs => {
    return Search.common({
      filters: new FilterId().equal(args.id),
      includeVector: args.includeVector,
      returnMetadata: ['creationTime', 'updateTime', 'isConsistent'],
      returnProperties: args.returnProperties,
      returnReferences: args.returnReferences,
    });
  };

  public static hybrid = async <T, V, I>(
    args: {
      query: string;
      supportsVectors: boolean;
    },
    opts?: HybridOptions<T, V, I>
  ): Promise<SearchHybridArgs> => {
    return {
      ...Search.common<T, V, I>(opts),
      hybridSearch: await Serialize.hybridSearch({ ...args, ...opts }),
      groupBy: Search.isGroupBy<GroupByHybridOptions<T, V, I>>(opts)
        ? Search.groupBy(opts.groupBy)
        : undefined,
    };
  };

  public static nearAudio = <T, V, I>(
    args: {
      audio: string;
    },
    opts?: NearOptions<T, V, I>
  ): SearchNearAudioArgs => {
    return {
      ...Search.common(opts),
      nearAudio: Serialize.nearAudioSearch({ ...args, ...opts }),
      groupBy: Search.isGroupBy<GroupByNearOptions<T, V, I>>(opts) ? Search.groupBy(opts.groupBy) : undefined,
    };
  };

  public static nearDepth = <T, V, I>(
    args: {
      depth: string;
    },
    opts?: NearOptions<T, V, I>
  ): SearchNearDepthArgs => {
    return {
      ...Search.common(opts),
      nearDepth: Serialize.nearDepthSearch({ ...args, ...opts }),
      groupBy: Search.isGroupBy<GroupByNearOptions<T, V, I>>(opts) ? Search.groupBy(opts.groupBy) : undefined,
    };
  };

  public static nearImage = <T, V, I>(
    args: {
      image: string;
    },
    opts?: NearOptions<T, V, I>
  ): SearchNearImageArgs => {
    return {
      ...Search.common(opts),
      nearImage: Serialize.nearImageSearch({ ...args, ...opts }),
      groupBy: Search.isGroupBy<GroupByNearOptions<T, V, I>>(opts) ? Search.groupBy(opts.groupBy) : undefined,
    };
  };

  public static nearIMU = <T, V, I>(
    args: {
      imu: string;
    },
    opts?: NearOptions<T, V, I>
  ): SearchNearIMUArgs => {
    return {
      ...Search.common(opts),
      nearImu: Serialize.nearIMUSearch({ ...args, ...opts }),
      groupBy: Search.isGroupBy<GroupByNearOptions<T, V, I>>(opts) ? Search.groupBy(opts.groupBy) : undefined,
    };
  };

  public static nearObject = <T, V, I>(
    args: { id: string },
    opts?: NearOptions<T, V, I>
  ): SearchNearObjectArgs => {
    return {
      ...Search.common(opts),
      nearObject: Serialize.nearObjectSearch({ ...args, ...opts }),
      groupBy: Search.isGroupBy<GroupByNearOptions<T, V, I>>(opts) ? Search.groupBy(opts.groupBy) : undefined,
    };
  };

  public static nearText = <T, V, I>(
    args: {
      query: string | string[];
    },
    opts?: NearTextOptions<T, V, I>
  ): SearchNearTextArgs => {
    return {
      ...Search.common(opts),
      nearText: Serialize.nearTextSearch({ ...args, ...opts }),
      groupBy: Search.isGroupBy<GroupByNearOptions<T, V, I>>(opts) ? Search.groupBy(opts.groupBy) : undefined,
    };
  };

  public static nearThermal = <T, V, I>(
    args: { thermal: string },
    opts?: NearOptions<T, V, I>
  ): SearchNearThermalArgs => {
    return {
      ...Search.common(opts),
      nearThermal: Serialize.nearThermalSearch({ ...args, ...opts }),
      groupBy: Search.isGroupBy<GroupByNearOptions<T, V, I>>(opts) ? Search.groupBy(opts.groupBy) : undefined,
    };
  };

  public static nearVector = async <T, V, I>(
    args: {
      vector: NearVectorInputType;
      supportsVectors: boolean;
    },
    opts?: NearOptions<T, V, I>
  ): Promise<SearchNearVectorArgs> => {
    return {
      ...Search.common(opts),
      nearVector: await Serialize.nearVectorSearch({ ...args, ...opts }),
      groupBy: Search.isGroupBy<GroupByNearOptions<T, V, I>>(opts) ? Search.groupBy(opts.groupBy) : undefined,
    };
  };
  public static nearVideo = <T, V, I>(
    args: { video: string },
    opts?: NearOptions<T, V, I>
  ): SearchNearVideoArgs => {
    return {
      ...Search.common(opts),
      nearVideo: Serialize.nearVideoSearch({ ...args, ...opts }),
      groupBy: Search.isGroupBy<GroupByNearOptions<T, V, I>>(opts) ? Search.groupBy(opts.groupBy) : undefined,
    };
  };
}

/** Default hybrid alpha, the Weaviate core default. */
export const DEFAULT_HYBRID_ALPHA = 0.75;

export class Serialize {
  static aggregate = Aggregate;
  static search = Search;

  public static isNamedVectors = <T, V, I>(opts?: BaseNearOptions<T, V, I>): boolean => {
    return Array.isArray(opts?.includeVector) || opts?.targetVector !== undefined;
  };

  public static isMultiTarget = <T, V, I>(opts?: BaseNearOptions<T, V, I>): boolean => {
    return opts?.targetVector !== undefined && !TargetVectorInputGuards.isSingle(opts.targetVector);
  };

  public static isMultiWeightPerTarget = <T, V, I>(opts?: BaseNearOptions<T, V, I>): boolean => {
    return (
      opts?.targetVector !== undefined &&
      TargetVectorInputGuards.isMultiJoin(opts.targetVector) &&
      opts.targetVector.weights !== undefined &&
      Object.values(opts.targetVector.weights).some(ArrayInputGuards.is1DArray)
    );
  };

  public static isMultiVector = (vec?: NearVectorInputType): boolean => {
    return (
      vec !== undefined &&
      !Array.isArray(vec) &&
      Object.values(vec).some(ArrayInputGuards.is1DArray || ArrayInputGuards.is2DArray)
    );
  };

  public static isMultiVectorPerTarget = (vec?: NearVectorInputType): boolean => {
    return vec !== undefined && !Array.isArray(vec) && Object.values(vec).some(ArrayInputGuards.is2DArray);
  };

  private static withImages = async <T extends Record<string, any>>(
    config: T,
    toBase64FromMedia: ToBase64FromMedia,
    imgs?: (string | Buffer)[],
    imgProps?: string[]
  ): Promise<T> => {
    if (imgs == undefined && imgProps == undefined) {
      return config;
    }
    return {
      ...config,
      images: TextArray.fromPartial({
        values: imgs ? await Promise.all(imgs.map(toBase64FromMedia)) : undefined,
      }),
      imageProperties: TextArray.fromPartial({ values: imgProps }),
    };
  };

  private static generativeQuery = async (
    generative: GenerativeConfigRuntime,
    toBase64FromMedia: ToBase64FromMedia,
    opts?: { metadata?: boolean; images?: (string | Buffer)[]; imageProperties?: string[] }
  ): Promise<GenerativeProvider> => {
    const provider = GenerativeProvider.fromPartial({ returnMetadata: opts?.metadata });
    switch (generative.name) {
      case 'generative-anthropic':
        provider.anthropic = await Serialize.withImages(
          generative.config || {},
          toBase64FromMedia,
          opts?.images,
          opts?.imageProperties
        );
        break;
      case 'generative-anyscale':
        provider.anyscale = generative.config || {};
        break;
      case 'generative-aws':
        provider.aws = await Serialize.withImages(
          generative.config || {},
          toBase64FromMedia,
          opts?.images,
          opts?.imageProperties
        );
        break;
      case 'generative-cohere':
        provider.cohere = await Serialize.withImages(
          generative.config || {},
          toBase64FromMedia,
          opts?.images,
          opts?.imageProperties
        );
        break;
      case 'generative-databricks':
        provider.databricks = generative.config || {};
        break;
      case 'generative-dummy':
        provider.dummy = generative.config || {};
        break;
      case 'generative-friendliai':
        provider.friendliai = generative.config || {};
        break;
      case 'generative-google':
        provider.google = await Serialize.withImages(
          generative.config || {},
          toBase64FromMedia,
          opts?.images,
          opts?.imageProperties
        );
        break;
      case 'generative-mistral':
        provider.mistral = generative.config || {};
        break;
      case 'generative-nvidia':
        provider.nvidia = generative.config || {};
        break;
      case 'generative-ollama':
        provider.ollama = await Serialize.withImages(
          generative.config || {},
          toBase64FromMedia,
          opts?.images,
          opts?.imageProperties
        );
        break;
      case 'generative-openai':
        provider.openai = await Serialize.withImages(
          generative.config || {},
          toBase64FromMedia,
          opts?.images,
          opts?.imageProperties
        );
        break;
    }
    return provider;
  };

  public static generative = async <T>(
    args: { supportsSingleGrouped: boolean },
    toBase64FromMedia: ToBase64FromMedia,
    opts?: GenerateOptions<T, GenerativeConfigRuntime | undefined>
  ): Promise<GenerativeSearch> => {
    const singlePrompt = Serialize.isSinglePrompt(opts?.singlePrompt)
      ? opts.singlePrompt.prompt
      : opts?.singlePrompt;
    const singlePromptDebug = Serialize.isSinglePrompt(opts?.singlePrompt)
      ? opts.singlePrompt.debug
      : undefined;

    const groupedTask = Serialize.isGroupedTask(opts?.groupedTask)
      ? opts.groupedTask.prompt
      : opts?.groupedTask;
    const groupedProperties = Serialize.isGroupedTask(opts?.groupedTask)
      ? opts.groupedTask.nonBlobProperties
      : opts?.groupedProperties;

    const singleOpts = Serialize.isSinglePrompt(opts?.singlePrompt) ? opts.singlePrompt : undefined;
    const groupedOpts = Serialize.isGroupedTask(opts?.groupedTask) ? opts.groupedTask : undefined;

    return args.supportsSingleGrouped
      ? GenerativeSearch.fromPartial({
          single: opts?.singlePrompt
            ? GenerativeSearch_Single.fromPartial({
                prompt: singlePrompt,
                debug: singlePromptDebug,
                queries: opts.config
                  ? [await Serialize.generativeQuery(opts.config, toBase64FromMedia, singleOpts)]
                  : undefined,
              })
            : undefined,
          grouped: opts?.groupedTask
            ? GenerativeSearch_Grouped.fromPartial({
                task: groupedTask,
                queries: opts.config
                  ? [await Serialize.generativeQuery(opts.config, toBase64FromMedia, groupedOpts)]
                  : undefined,
                properties: groupedProperties
                  ? TextArray.fromPartial({ values: groupedProperties as string[] })
                  : undefined,
              })
            : undefined,
        })
      : GenerativeSearch.fromPartial({
          singleResponsePrompt: singlePrompt,
          groupedResponseTask: groupedTask,
          groupedProperties: groupedProperties as string[],
        });
  };

  public static isSinglePrompt(arg?: string | SinglePrompt): arg is SinglePrompt {
    return typeof arg !== 'string' && arg !== undefined && arg.prompt !== undefined;
  }

  public static isGroupedTask<T>(arg?: string | GroupedTask<T>): arg is GroupedTask<T> {
    return typeof arg !== 'string' && arg !== undefined && arg.prompt !== undefined;
  }

  private static bm25QueryProperties = <T>(
    properties?: (PrimitiveKeys<T> | Bm25QueryProperty<T>)[]
  ): string[] | undefined => {
    return properties?.map((property) => {
      if (typeof property === 'string') {
        return property;
      } else {
        return `${property.name}^${property.weight}`;
      }
    });
  };

  private static bm25SearchOperator = (
    searchOperator?: Bm25OperatorOptions
  ): SearchOperatorOptions | undefined => {
    switch (searchOperator?.operator) {
      case undefined:
        break;
      case 'And' as const:
        return SearchOperatorOptions.fromPartial({ operator: SearchOperatorOptions_Operator.OPERATOR_AND });
      case 'AndCross' as const:
        return SearchOperatorOptions.fromPartial({
          operator: SearchOperatorOptions_Operator.OPERATOR_AND_CROSS,
        });
      case 'Or' as const:
        return SearchOperatorOptions.fromPartial({
          operator: SearchOperatorOptions_Operator.OPERATOR_OR,
          minimumOrTokensMatch: searchOperator.minimumMatch,
        });
    }
  };

  public static bm25Search = <T>(args: { query: string } & Bm25SearchOptions<T>): BM25 => {
    return BM25.fromPartial({
      query: args.query,
      properties: this.bm25QueryProperties(args.queryProperties),
      searchOperator: this.bm25SearchOperator(args.operator),
    });
  };

  private static diversitySelection(diversity: DiversityConfig | undefined): Selection | undefined {
    if (diversity === undefined || !Diversity.isMMR(diversity)) {
      return;
    }
    return {
      mmr: {
        balance: diversity.balance,
        limit: diversity.limit,
        minDistance: diversity.minDistance,
      },
    };
  }

  public static isHybridVectorSearch = <T, V, I>(
    vector: BaseHybridOptions<T, V, I>['vector']
  ): vector is
    | PrimitiveVectorType
    | Record<
        string,
        PrimitiveVectorType | ListOfVectors<SingleVectorType> | ListOfVectors<MultiVectorType>
      > => {
    return (
      vector !== undefined &&
      !Serialize.isHybridNearTextSearch(vector) &&
      !Serialize.isHybridNearVectorSearch(vector)
    );
  };

  public static isHybridNearTextSearch = <T, V, I>(
    vector: BaseHybridOptions<T, V, I>['vector']
  ): vector is HybridNearTextSubSearch => {
    return (vector as HybridNearTextSubSearch)?.query !== undefined;
  };

  public static isHybridNearVectorSearch = <T, V, I>(
    vector: BaseHybridOptions<T, V, I>['vector']
  ): vector is HybridNearVectorSubSearch => {
    return (vector as HybridNearVectorSubSearch)?.vector !== undefined;
  };

  private static hybridVector = async <T, V, I>(args: {
    supportsVectors: boolean;
    vector?: BaseHybridOptions<T, V, I>['vector'];
    targetVector?: BaseHybridOptions<T, V, I>['targetVector'];
  }) => {
    const vector = args.vector;
    if (Serialize.isHybridVectorSearch(vector)) {
      const { targets, targetVectors, vectorBytes, vectorPerTarget, vectorForTargets, vectors } =
        await Serialize.vectors({
          ...args,
          argumentName: 'vector',
          vector: vector,
        });
      return vectorBytes !== undefined
        ? { vectorBytes, targetVectors, targets }
        : {
            targetVectors,
            targets,
            nearVector:
              vectorForTargets != undefined || vectorPerTarget != undefined
                ? NearVector.fromPartial({
                    vectorForTargets,
                    vectorPerTarget,
                  })
                : undefined,
            vectors,
          };
    } else if (Serialize.isHybridNearTextSearch(vector)) {
      const { targetVectors, targets } = Serialize.targetVector(args);
      return {
        targets,
        targetVectors,
        nearText: NearTextSearch.fromPartial({
          query: typeof vector.query === 'string' ? [vector.query] : vector.query,
          certainty: vector.certainty,
          distance: vector.distance,
          moveAway: vector.moveAway ? NearTextSearch_Move.fromPartial(vector.moveAway) : undefined,
          moveTo: vector.moveTo ? NearTextSearch_Move.fromPartial(vector.moveTo) : undefined,
        }),
      };
    } else if (Serialize.isHybridNearVectorSearch(vector)) {
      const { targetVectors, targets, vectorBytes, vectorPerTarget, vectorForTargets, vectors } =
        await Serialize.vectors({
          ...args,
          argumentName: 'vector',
          vector: vector.vector,
        });
      return {
        targetVectors,
        targets,
        nearVector: NearVector.fromPartial({
          certainty: vector.certainty,
          distance: vector.distance,
          vectorBytes,
          vectorPerTarget,
          vectorForTargets,
          vectors,
        }),
      };
    } else {
      const { targets, targetVectors } = Serialize.targetVector(args);
      return { targets, targetVectors };
    }
  };

  public static hybridSearch = async <T, V>(
    args: {
      query: string;
      supportsVectors: boolean;
    } & HybridSearchOptions<T, V>
  ): Promise<Hybrid> => {
    const fusionType = (fusionType?: string): Hybrid_FusionType => {
      switch (fusionType) {
        case 'Ranked':
          return Hybrid_FusionType.FUSION_TYPE_RANKED;
        case 'RelativeScore':
          return Hybrid_FusionType.FUSION_TYPE_RELATIVE_SCORE;
        default:
          return Hybrid_FusionType.FUSION_TYPE_UNSPECIFIED;
      }
    };
    const { targets, targetVectors, vectorBytes, nearText, nearVector, vectors } =
      await Serialize.hybridVector(args);
    return Hybrid.fromPartial({
      query: args.query,
      alpha: args.alpha !== undefined ? args.alpha : DEFAULT_HYBRID_ALPHA,
      properties: this.bm25QueryProperties(args.queryProperties),
      vectorBytes: vectorBytes,
      vectorDistance: args.maxVectorDistance,
      fusionType: fusionType(args.fusionType),
      bm25SearchOperator: this.bm25SearchOperator(args.bm25Operator),
      selection: this.diversitySelection(args.diversity),
      targetVectors,
      targets,
      nearText,
      nearVector,
      vectors,
    });
  };

  public static nearAudioSearch = <T, V, I>(
    args: { audio: string } & NearOptions<T, V, I>
  ): NearAudioSearch => {
    const { targets, targetVectors } = Serialize.targetVector(args);
    return NearAudioSearch.fromPartial({
      audio: args.audio,
      certainty: args.certainty,
      distance: args.distance,
      selection: Search.selection(args.diversity),
      targetVectors,
      targets,
    });
  };

  public static nearDepthSearch = <T, V, I>(
    args: { depth: string } & NearOptions<T, V, I>
  ): NearDepthSearch => {
    const { targets, targetVectors } = Serialize.targetVector(args);
    return NearDepthSearch.fromPartial({
      depth: args.depth,
      certainty: args.certainty,
      distance: args.distance,
      selection: Search.selection(args.diversity),
      targetVectors,
      targets,
    });
  };

  public static nearImageSearch = <T, V, I>(
    args: { image: string } & NearOptions<T, V, I>
  ): NearImageSearch => {
    const { targets, targetVectors } = Serialize.targetVector(args);
    return NearImageSearch.fromPartial({
      image: args.image,
      certainty: args.certainty,
      distance: args.distance,
      selection: Search.selection(args.diversity),
      targetVectors,
      targets,
    });
  };

  public static nearIMUSearch = <T, V, I>(args: { imu: string } & NearOptions<T, V, I>): NearIMUSearch => {
    const { targets, targetVectors } = Serialize.targetVector(args);
    return NearIMUSearch.fromPartial({
      imu: args.imu,
      certainty: args.certainty,
      distance: args.distance,
      selection: Search.selection(args.diversity),
      targetVectors,
      targets,
    });
  };

  public static nearObjectSearch = <T, V, I>(args: { id: string } & NearOptions<T, V, I>): NearObject => {
    const { targets, targetVectors } = Serialize.targetVector(args);
    return NearObject.fromPartial({
      id: args.id,
      certainty: args.certainty,
      distance: args.distance,
      selection: Search.selection(args.diversity),
      targetVectors,
      targets,
    });
  };

  public static nearTextSearch = <V>(args: {
    query: string | string[];
    targetVector?: TargetVectorInputType<V>;
    certainty?: number;
    distance?: number;
    diversity?: DiversityConfig;
    moveAway?: { concepts?: string[]; force?: number; objects?: string[] };
    moveTo?: { concepts?: string[]; force?: number; objects?: string[] };
  }) => {
    const { targets, targetVectors } = Serialize.targetVector(args);
    return NearTextSearch.fromPartial({
      query: typeof args.query === 'string' ? [args.query] : args.query,
      certainty: args.certainty,
      distance: args.distance,
      selection: Search.selection(args.diversity),
      targets,
      targetVectors,
      moveAway: args.moveAway
        ? NearTextSearch_Move.fromPartial({
            concepts: args.moveAway.concepts,
            force: args.moveAway.force,
            uuids: args.moveAway.objects,
          })
        : undefined,
      moveTo: args.moveTo
        ? NearTextSearch_Move.fromPartial({
            concepts: args.moveTo.concepts,
            force: args.moveTo.force,
            uuids: args.moveTo.objects,
          })
        : undefined,
    });
  };

  public static nearThermalSearch = <T, V, I>(
    args: { thermal: string } & NearOptions<T, V, I>
  ): NearThermalSearch => {
    const { targets, targetVectors } = Serialize.targetVector(args);
    return NearThermalSearch.fromPartial({
      thermal: args.thermal,
      certainty: args.certainty,
      distance: args.distance,
      selection: Search.selection(args.diversity),
      targetVectors,
      targets,
    });
  };

  private static vectorToBytes = (vector: number[]): Uint8Array => {
    const uint32len = 4;
    const dv = new DataView(new ArrayBuffer(vector.length * uint32len));
    vector.forEach((v, i) => dv.setFloat32(i * uint32len, v, true));
    return new Uint8Array(dv.buffer);
  };

  /**
   * Convert a 2D array of numbers to a Uint8Array
   *
   * Defined as an async method so that control can be relinquished back to the event loop on each outer loop for large vectors
   */
  private static vectorsToBytes = async (vectors: number[][]): Promise<Uint8Array> => {
    if (vectors.length === 0) {
      return new Uint8Array();
    }
    const dim = vectors[0].length;
    if (vectors.some((vector) => vector.length !== dim)) {
      throw new WeaviateInvalidInputError('All vectors in a multi-vector must have the same dimension.');
    }
    if (dim === 0) {
      return new Uint8Array();
    }

    const uint16Len = 2;
    const uint32len = 4;

    const dv = new DataView(new ArrayBuffer(uint16Len + vectors.length * dim * uint32len));
    dv.setUint16(0, dim, true);
    dv.setUint16(uint16Len, vectors.length, true);
    await Promise.all(
      vectors.map((vector, i) =>
        yieldToEventLoop().then(() =>
          vector.forEach((v, j) => dv.setFloat32(uint16Len + i * dim * uint32len + j * uint32len, v, true))
        )
      )
    );

    return new Uint8Array(dv.buffer);
  };

  public static nearVectorSearch = async <V>(args: {
    vector: NearVectorInputType;
    supportsVectors: boolean;
    certainty?: number;
    distance?: number;
    diversity?: DiversityConfig;
    targetVector?: TargetVectorInputType<V>;
  }): Promise<NearVector> =>
    NearVector.fromPartial({
      certainty: args.certainty,
      distance: args.distance,
      selection: Search.selection(args.diversity),
      ...(await Serialize.vectors({
        ...args,
        argumentName: 'nearVector',
      })),
    });

  public static targetVector = <V>(args?: {
    targetVector?: TargetVectorInputType<V>;
  }): { targets?: Targets; targetVectors?: string[] } => {
    if (args?.targetVector === undefined) {
      return {};
    } else if (TargetVectorInputGuards.isSingle(args.targetVector)) {
      return {
        targets: Targets.fromPartial({
          targetVectors: [args.targetVector],
        }),
      };
    } else if (TargetVectorInputGuards.isMulti(args.targetVector)) {
      return {
        targets: Targets.fromPartial({
          targetVectors: args.targetVector,
        }),
      };
    } else {
      return { targets: Serialize.targets(args.targetVector) };
    }
  };

  static vectors = async <V>(args: {
    supportsVectors: boolean;
    argumentName: 'nearVector' | 'vector';
    targetVector?: TargetVectorInputType<V>;
    vector?: NearVectorInputType;
  }): Promise<{
    targetVectors?: string[];
    targets?: Targets;
    vectorBytes?: Uint8Array;
    vectors?: Vectors[];
    vectorPerTarget?: Record<string, Uint8Array>;
    vectorForTargets?: VectorForTarget[];
  }> => {
    const invalidVectorError =
      new WeaviateInvalidInputError(`${args.argumentName} argument must be populated and:
            - an array of numbers (number[])
            - an object with target names as keys and 1D and/or 2D arrays of numbers (number[] or number[][]) as values
      received: ${args.vector} and ${args.targetVector}`);

    if (args.vector === undefined) {
      return Serialize.targetVector(args);
    }
    if (NearVectorInputGuards.isObject(args.vector)) {
      if (Object.keys(args.vector).length === 0) {
        throw invalidVectorError;
      }
      const vectorForTargets: VectorForTarget[] = [];
      for (const [target, vector] of Object.entries(args.vector)) {
        if (!args.supportsVectors) {
          if (NearVectorInputGuards.isListOf2D(vector)) {
            throw new WeaviateUnsupportedFeatureError(
              'Lists of multi-vectors are not supported in Weaviate <1.29.0'
            );
          }
          if (ArrayInputGuards.is2DArray(vector)) {
            vector.forEach((v) =>
              vectorForTargets.push({ name: target, vectorBytes: Serialize.vectorToBytes(v), vectors: [] })
            );
            continue;
          }
          if (NearVectorInputGuards.isListOf1D(vector)) {
            vector.vectors.forEach((v) =>
              vectorForTargets.push({
                name: target,
                vectorBytes: Serialize.vectorToBytes(v),
                vectors: [],
              })
            );
            continue;
          }
          vectorForTargets.push({ name: target, vectorBytes: Serialize.vectorToBytes(vector), vectors: [] });
          continue;
        }
        const vectorForTarget: VectorForTarget = {
          name: target,
          vectorBytes: new Uint8Array(),
          vectors: [],
        };
        if (NearVectorInputGuards.isListOf1D(vector)) {
          vectorForTarget.vectors.push(
            Vectors.fromPartial({
              type: Vectors_VectorType.VECTOR_TYPE_SINGLE_FP32,
              vectorBytes: await Serialize.vectorsToBytes(vector.vectors), // eslint-disable-line no-await-in-loop
            })
          );
        } else if (NearVectorInputGuards.isListOf2D(vector)) {
          for (const v of vector.vectors) {
            vectorForTarget.vectors.push(
              Vectors.fromPartial({
                type: Vectors_VectorType.VECTOR_TYPE_MULTI_FP32,
                vectorBytes: await Serialize.vectorsToBytes(v), // eslint-disable-line no-await-in-loop
              })
            );
          }
        } else if (ArrayInputGuards.is2DArray(vector)) {
          vectorForTarget.vectors.push(
            Vectors.fromPartial({
              type: Vectors_VectorType.VECTOR_TYPE_MULTI_FP32,
              vectorBytes: await Serialize.vectorsToBytes(vector), // eslint-disable-line no-await-in-loop
            })
          );
        } else {
          vectorForTarget.vectors.push(
            Vectors.fromPartial({
              type: Vectors_VectorType.VECTOR_TYPE_SINGLE_FP32,
              vectorBytes: Serialize.vectorToBytes(vector),
            })
          );
        }
        vectorForTargets.push(vectorForTarget);
      }
      return args.targetVector !== undefined
        ? {
            ...Serialize.targetVector(args),
            vectorForTargets,
          }
        : {
            targetVectors: undefined,
            targets: Targets.fromPartial({
              targetVectors: vectorForTargets.map((v) => v.name),
            }),
            vectorForTargets,
          };
    }
    if (args.vector.length === 0) {
      throw invalidVectorError;
    }
    if (NearVectorInputGuards.is1D(args.vector)) {
      const { targetVectors, targets } = Serialize.targetVector(args);
      const vectorBytes = Serialize.vectorToBytes(args.vector);
      return args.supportsVectors
        ? {
            targets,
            targetVectors,
            vectors: [Vectors.fromPartial({ type: Vectors_VectorType.VECTOR_TYPE_SINGLE_FP32, vectorBytes })],
          }
        : {
            targets,
            targetVectors,
            vectorBytes,
          };
    }
    if (NearVectorInputGuards.is2D(args.vector)) {
      if (!args.supportsVectors) {
        throw new WeaviateUnsupportedFeatureError('Multi-vectors are not supported in Weaviate <1.29.0');
      }
      const { targetVectors, targets } = Serialize.targetVector(args);
      const vectorBytes = await Serialize.vectorsToBytes(args.vector);
      return {
        targets,
        targetVectors,
        vectors: [Vectors.fromPartial({ type: Vectors_VectorType.VECTOR_TYPE_MULTI_FP32, vectorBytes })],
      };
    }
    throw invalidVectorError;
  };

  private static targets = <V>(
    targets: MultiTargetVectorJoin<V>
  ): {
    combination: CombinationMethod;
    targetVectors: string[];
    weightsForTargets: WeightsForTarget[];
  } => {
    let combination: CombinationMethod;
    switch (targets.combination) {
      case 'sum':
        combination = CombinationMethod.COMBINATION_METHOD_TYPE_SUM;
        break;
      case 'average':
        combination = CombinationMethod.COMBINATION_METHOD_TYPE_AVERAGE;
        break;
      case 'minimum':
        combination = CombinationMethod.COMBINATION_METHOD_TYPE_MIN;
        break;
      case 'relative-score':
        combination = CombinationMethod.COMBINATION_METHOD_TYPE_RELATIVE_SCORE;
        break;
      case 'manual-weights':
        combination = CombinationMethod.COMBINATION_METHOD_TYPE_MANUAL;
        break;
      default:
        throw new Error('Invalid combination method');
    }
    if (targets.weights !== undefined) {
      const weightsForTargets: WeightsForTarget[] = Object.entries(targets.weights)
        .map(([target, weight]) => {
          return {
            target,
            weight: weight as number | number[],
          };
        })
        .reduce((acc, { target, weight }) => {
          return Array.isArray(weight)
            ? acc.concat(weight.map((w) => ({ target, weight: w })))
            : acc.concat([{ target, weight }]);
        }, [] as WeightsForTarget[]);
      return {
        combination,
        targetVectors: weightsForTargets.map((w) => w.target),
        weightsForTargets,
      };
    } else {
      return {
        combination,
        targetVectors: targets.targetVectors,
        weightsForTargets: [],
      };
    }
  };

  public static nearVideoSearch = <T, V, I>(
    args: { video: string } & NearOptions<T, V, I>
  ): NearVideoSearch => {
    const { targets, targetVectors } = Serialize.targetVector(args);
    return NearVideoSearch.fromPartial({
      video: args.video,
      certainty: args.certainty,
      distance: args.distance,
      selection: Search.selection(args.diversity),
      targetVectors,
      targets,
    });
  };

  private static boostCurve(curve?: Curve): Boost_DecayCurve {
    switch (curve) {
      case 'exponential':
        return Boost_DecayCurve.DECAY_CURVE_EXPONENTIAL;
      case 'gaussian':
        return Boost_DecayCurve.DECAY_CURVE_GAUSS;
      case 'linear':
        return Boost_DecayCurve.DECAY_CURVE_LINEAR;
      default:
        return Boost_DecayCurve.DECAY_CURVE_UNSPECIFIED;
    }
  }

  private static boostModifier(modifier?: Modifier): Boost_PropertyValueModifier {
    switch (modifier) {
      case 'log1p':
        return Boost_PropertyValueModifier.PROPERTY_VALUE_MODIFIER_LOG1P;
      case 'sqrt':
        return Boost_PropertyValueModifier.PROPERTY_VALUE_MODIFIER_SQRT;
      default:
        return Boost_PropertyValueModifier.PROPERTY_VALUE_MODIFIER_UNSPECIFIED;
    }
  }

  public static boostGRPC = (boost: BoostOptions): BoostGRPC => {
    const out: BoostGRPC = { weight: boost.weight, depth: boost.depth, conditions: [] };
    for (const cond of boost.conditions) {
      let condProto: Boost_Condition = { weight: cond.weight };
      const { type, ...func } = cond.func;

      switch (type) {
        case 'filter':
          condProto = {
            ...condProto,
            filter: this.filtersGRPC(func as FilterValue),
          };
          break;
        case 'timeDecay': {
          const { curve, decay, ...timeDecay } = func as TimeDecay;
          condProto = {
            ...condProto,
            timeDecay: Boost_TimeDecayFunction.fromPartial({
              ...timeDecay,
              curve: this.boostCurve(curve),
              decayValue: decay,
            }),
          };
          break;
        }
        case 'numericDecay': {
          const { curve, decay, ...numericDecay } = func as NumericDecay;
          condProto = {
            ...condProto,
            numericDecay: Boost_NumericDecayFunction.fromPartial({
              ...numericDecay,
              curve: this.boostCurve(curve),
              decayValue: decay,
            }),
          };
          break;
        }
        case 'propertyValue': {
          const { modifier, ...propertyValue } = func as PropertyValue;
          condProto = {
            ...condProto,
            propertyValue: Boost_PropertyValueFunction.fromPartial({
              ...propertyValue,
              modifier: this.boostModifier(modifier),
            }),
          };
          break;
        }
      }
      out.conditions.push(condProto);
    }

    return out;
  };

  public static filtersGRPC = (filters: FilterValue): FiltersGRPC => {
    const resolveFilters = (filters: FilterValue): FiltersGRPC[] => {
      const out: FiltersGRPC[] = [];
      filters.filters?.forEach((val) => out.push(Serialize.filtersGRPC(val)));
      return out;
    };
    const { value } = filters;
    switch (filters.operator) {
      case 'And':
        return FiltersGRPC.fromPartial({
          operator: Filters_Operator.OPERATOR_AND,
          filters: resolveFilters(filters),
        });
      case 'Or':
        return FiltersGRPC.fromPartial({
          operator: Filters_Operator.OPERATOR_OR,
          filters: resolveFilters(filters),
        });
      case 'Not':
        return FiltersGRPC.fromPartial({
          operator: Filters_Operator.OPERATOR_NOT,
          filters: resolveFilters(filters),
        });
      default:
        return FiltersGRPC.fromPartial({
          operator: Serialize.operator(filters.operator),
          target: filters.target,
          valueText: this.filtersGRPCValueText(value),
          valueTextArray: this.filtersGRPCValueTextArray(value),
          valueInt: FilterGuards.isInt(value) ? value : undefined,
          valueIntArray: FilterGuards.isIntArray(value) ? { values: value } : undefined,
          valueNumber: FilterGuards.isFloat(value) ? value : undefined,
          valueNumberArray: FilterGuards.isFloatArray(value) ? { values: value } : undefined,
          valueBoolean: FilterGuards.isBoolean(value) ? value : undefined,
          valueBooleanArray: FilterGuards.isBooleanArray(value) ? { values: value } : undefined,
          valueGeo: FilterGuards.isGeoRange(value) ? value : undefined,
        });
    }
  };

  private static filtersGRPCValueText = (value: any) => {
    if (FilterGuards.isText(value)) {
      return value;
    } else if (FilterGuards.isDate(value)) {
      return value.toISOString();
    } else {
      return undefined;
    }
  };

  private static filtersGRPCValueTextArray = (value: any) => {
    if (FilterGuards.isTextArray(value)) {
      return { values: value };
    } else if (FilterGuards.isDateArray(value)) {
      return { values: value.map((v) => v.toISOString()) };
    } else {
      return undefined;
    }
  };

  private static filterTargetToREST = (target: FilterTarget): string[] => {
    if (target.property) {
      return [target.property];
    } else if (target.singleTarget) {
      throw new WeaviateSerializationError(
        'Cannot use Filter.byRef() in the aggregate API currently. Instead use Filter.byRefMultiTarget() and specify the target collection explicitly.'
      );
    } else if (target.multiTarget) {
      if (target.multiTarget.target === undefined) {
        throw new WeaviateSerializationError(
          `target of multiTarget filter was unexpectedly undefined: ${target}`
        );
      }
      return [
        target.multiTarget.on,
        target.multiTarget.targetCollection,
        ...Serialize.filterTargetToREST(target.multiTarget.target),
      ];
    } else if (target.count) {
      return [target.count.on];
    } else {
      return [];
    }
  };

  public static filtersREST = (filters: FilterValue): WhereFilter => {
    const { value } = filters;
    if (filters.operator === 'And' || filters.operator === 'Or' || filters.operator === 'Not') {
      return {
        operator: filters.operator,
        operands: filters.filters?.map(Serialize.filtersREST),
      };
    } else {
      if (filters.target === undefined) {
        throw new WeaviateSerializationError(`target of filter was unexpectedly undefined: ${filters}`);
      }
      const out = {
        path: Serialize.filterTargetToREST(filters.target),
        operator: filters.operator,
      };
      if (FilterGuards.isText(value)) {
        return {
          ...out,
          valueText: value,
        };
      } else if (FilterGuards.isTextArray(value)) {
        return {
          ...out,
          valueTextArray: value,
        };
      } else if (FilterGuards.isInt(value)) {
        return {
          ...out,
          valueInt: value,
        };
      } else if (FilterGuards.isIntArray(value)) {
        return {
          ...out,
          valueIntArray: value,
        };
      } else if (FilterGuards.isBoolean(value)) {
        return {
          ...out,
          valueBoolean: value,
        };
      } else if (FilterGuards.isBooleanArray(value)) {
        return {
          ...out,
          valueBooleanArray: value,
        };
      } else if (FilterGuards.isFloat(value)) {
        return {
          ...out,
          valueNumber: value,
        };
      } else if (FilterGuards.isFloatArray(value)) {
        return {
          ...out,
          valueNumberArray: value,
        };
      } else if (FilterGuards.isDate(value)) {
        return {
          ...out,
          valueDate: value.toISOString(),
        };
      } else if (FilterGuards.isDateArray(value)) {
        return {
          ...out,
          valueDateArray: value.map((v) => v.toISOString()),
        };
      } else if (FilterGuards.isGeoRange(value)) {
        return {
          ...out,
          valueGeoRange: {
            geoCoordinates: {
              latitude: value.latitude,
              longitude: value.longitude,
            },
            distance: {
              max: value.distance,
            },
          },
        };
      } else {
        throw new WeaviateInvalidInputError('Invalid filter value type');
      }
    }
  };

  private static operator = (operator: string): Filters_Operator => {
    switch (operator) {
      case 'Equal':
        return Filters_Operator.OPERATOR_EQUAL;
      case 'NotEqual':
        return Filters_Operator.OPERATOR_NOT_EQUAL;
      case 'ContainsAny':
        return Filters_Operator.OPERATOR_CONTAINS_ANY;
      case 'ContainsAll':
        return Filters_Operator.OPERATOR_CONTAINS_ALL;
      case 'ContainsNone':
        return Filters_Operator.OPERATOR_CONTAINS_NONE;
      case 'GreaterThan':
        return Filters_Operator.OPERATOR_GREATER_THAN;
      case 'GreaterThanEqual':
        return Filters_Operator.OPERATOR_GREATER_THAN_EQUAL;
      case 'LessThan':
        return Filters_Operator.OPERATOR_LESS_THAN;
      case 'LessThanEqual':
        return Filters_Operator.OPERATOR_LESS_THAN_EQUAL;
      case 'Like':
        return Filters_Operator.OPERATOR_LIKE;
      case 'WithinGeoRange':
        return Filters_Operator.OPERATOR_WITHIN_GEO_RANGE;
      case 'IsNull':
        return Filters_Operator.OPERATOR_IS_NULL;
      default:
        return Filters_Operator.OPERATOR_UNSPECIFIED;
    }
  };

  public static restProperties = (
    properties: Record<string, WeaviateField | undefined>,
    references?: Record<string, ReferenceInput<any> | undefined>
  ): Record<string, any> => {
    const parsedProperties: any = {};
    Object.keys(properties).forEach((key) => {
      const value = properties[key];
      if (DataGuards.isDate(value)) {
        parsedProperties[key] = value.toISOString();
      } else if (DataGuards.isDateArray(value)) {
        parsedProperties[key] = value.map((v) => v.toISOString());
      } else if (DataGuards.isPhoneNumber(value)) {
        parsedProperties[key] = {
          input: value.number,
          defaultCountry: value.defaultCountry,
        };
      } else if (DataGuards.isNestedArray(value)) {
        parsedProperties[key] = value.map((v) => Serialize.restProperties(v));
      } else if (DataGuards.isNested(value)) {
        parsedProperties[key] = Serialize.restProperties(value);
      } else {
        parsedProperties[key] = value;
      }
    });
    if (!references) return parsedProperties;
    for (const [key, value] of Object.entries(references)) {
      if (value === undefined) {
        continue;
      }
      if (ReferenceGuards.isReferenceManager(value)) {
        parsedProperties[key] = value.toBeaconObjs();
      } else if (ReferenceGuards.isUuid(value)) {
        parsedProperties[key] = [uuidToBeacon(value)];
      } else if (ReferenceGuards.isMultiTarget(value)) {
        parsedProperties[key] =
          typeof value.uuids === 'string'
            ? [uuidToBeacon(value.uuids, value.targetCollection)]
            : value.uuids.map((uuid) => uuidToBeacon(uuid, value.targetCollection));
      } else {
        let out: Beacon[] = [];
        value.forEach((v) => {
          if (ReferenceGuards.isReferenceManager(v)) {
            out = out.concat(v.toBeaconObjs());
          } else if (ReferenceGuards.isUuid(v)) {
            out.push(uuidToBeacon(v));
          } else {
            out = out.concat(
              (ReferenceGuards.isUuid(v.uuids) ? [v.uuids] : v.uuids).map((uuid) =>
                uuidToBeacon(uuid, v.targetCollection)
              )
            );
          }
        });
        parsedProperties[key] = out;
      }
    }
    return parsedProperties;
  };

  private static batchProperties = (
    properties?: Record<string, any>,
    references?: Record<string, ReferenceInput<any>>
  ): BatchObject_Properties => {
    const multiTarget: BatchObject_MultiTargetRefProps[] = [];
    const singleTarget: BatchObject_SingleTargetRefProps[] = [];
    const nonRefProperties: Record<string, any> = {};
    const emptyArray: string[] = [];
    const boolArray: BooleanArrayProperties[] = [];
    const textArray: TextArrayProperties[] = [];
    const intArray: IntArrayProperties[] = [];
    const floatArray: NumberArrayProperties[] = [];
    const objectProperties: ObjectProperties[] = [];
    const objectArrayProperties: ObjectArrayProperties[] = [];

    const resolveProps = (key: string, value: any) => {
      if (DataGuards.isEmptyArray(value)) {
        emptyArray.push(key);
      } else if (DataGuards.isBooleanArray(value)) {
        boolArray.push({
          propName: key,
          values: value,
        });
      } else if (DataGuards.isDateArray(value)) {
        textArray.push({
          propName: key,
          values: value.map((v) => v.toISOString()),
        });
      } else if (DataGuards.isTextArray(value)) {
        textArray.push({
          propName: key,
          values: value,
        });
      } else if (DataGuards.isIntArray(value)) {
        intArray.push({
          propName: key,
          values: value,
        });
      } else if (DataGuards.isFloatArray(value)) {
        floatArray.push({
          propName: key,
          values: [],
          valuesBytes: new Uint8Array(new Float64Array(value).buffer), // is double in proto => f64 in go
        });
      } else if (DataGuards.isDate(value)) {
        nonRefProperties[key] = value.toISOString();
      } else if (DataGuards.isPhoneNumber(value)) {
        nonRefProperties[key] = {
          input: value.number,
          defaultCountry: value.defaultCountry,
        };
      } else if (DataGuards.isGeoCoordinate(value)) {
        nonRefProperties[key] = value;
      } else if (DataGuards.isNestedArray(value)) {
        objectArrayProperties.push({
          propName: key,
          values: value.map((v) => ObjectPropertiesValue.fromPartial(Serialize.batchProperties(v))),
        });
      } else if (DataGuards.isNested(value)) {
        const parsed = Serialize.batchProperties(value);
        objectProperties.push({
          propName: key,
          value: ObjectPropertiesValue.fromPartial(parsed),
        });
      } else {
        nonRefProperties[key] = value;
      }
    };

    const resolveRefs = (key: string, value: ReferenceInput<any>) => {
      if (ReferenceGuards.isReferenceManager(value)) {
        if (value.isMultiTarget()) {
          multiTarget.push({
            propName: key,
            targetCollection: value.targetCollection,
            uuids: value.toBeaconStrings(),
          });
        } else {
          singleTarget.push({
            propName: key,
            uuids: value.toBeaconStrings(),
          });
        }
      } else if (ReferenceGuards.isUuid(value)) {
        singleTarget.push({
          propName: key,
          uuids: [value],
        });
      } else if (ReferenceGuards.isMultiTarget(value)) {
        multiTarget.push({
          propName: key,
          targetCollection: value.targetCollection,
          uuids: typeof value.uuids === 'string' ? [value.uuids] : value.uuids,
        });
      } else {
        value.forEach((v) => resolveRefs(key, v));
      }
    };

    if (properties) {
      Object.entries(properties).forEach(([key, value]) => resolveProps(key, value));
    }

    if (references) {
      Object.entries(references).forEach(([key, value]) => resolveRefs(key, value));
    }

    return {
      nonRefProperties: nonRefProperties,
      multiTargetRefProps: multiTarget,
      singleTargetRefProps: singleTarget,
      textArrayProperties: textArray,
      intArrayProperties: intArray,
      numberArrayProperties: floatArray,
      booleanArrayProperties: boolArray,
      objectProperties: objectProperties,
      objectArrayProperties: objectArrayProperties,
      emptyListProps: emptyArray,
    };
  };

  public static batchObject = <T>(
    collection: string,
    object: DataObject<T> | NonReferenceInputs<T>,
    requiresInsertFix: boolean,
    tenant?: string
  ) => {
    const obj = DataGuards.isDataObject(object)
      ? object
      : { id: undefined, properties: object, references: undefined, vectors: undefined };

    let vectorBytes: Uint8Array | undefined;
    let vectors: VectorsGrpc[] | undefined;
    if (obj.vectors !== undefined && !Array.isArray(obj.vectors)) {
      vectors = Object.entries(obj.vectors).flatMap(([k, v]) =>
        NearVectorInputGuards.is1D(v)
          ? [
              VectorsGrpc.fromPartial({
                vectorBytes: Serialize.vectorToBytes(v),
                name: k,
              }),
            ]
          : v.map((vv) =>
              VectorsGrpc.fromPartial({
                vectorBytes: Serialize.vectorToBytes(vv),
                name: k,
              })
            )
      );
    } else if (Array.isArray(obj.vectors) && requiresInsertFix) {
      vectors = [
        VectorsGrpc.fromPartial({
          vectorBytes: Serialize.vectorToBytes(obj.vectors),
          name: 'default',
        }),
      ];
      vectorBytes = Serialize.vectorToBytes(obj.vectors);
      // required in case collection was made with <1.24.0 and has since been migrated to >=1.24.0
    } else if (obj.vectors !== undefined) {
      vectorBytes = Serialize.vectorToBytes(obj.vectors);
    }
    const uuid = obj.id ? obj.id : uuidv4();
    return {
      grpc: BatchObjectGRPC.fromPartial({
        collection: collection,
        properties: Serialize.batchProperties(obj.properties, obj.references),
        tenant: tenant,
        uuid: uuid,
        vectorBytes,
        vectors,
      }),
      object: {
        ...obj,
        id: uuid,
        collection: collection,
        tenant: tenant,
      },
    };
  };

  public static batchObjects = <T>(
    collection: string,
    objects: (DataObject<T> | NonReferenceInputs<T>)[],
    requiresInsertFix: boolean,
    tenant?: string
  ): Promise<BatchObjects<T>> => {
    const objs: BatchObjectGRPC[] = [];
    const batch: BatchObject<T>[] = [];

    const iterate = (index: number) => {
      // This allows the potentially CPU-intensive work to be done in chunks
      // releasing control to the event loop after every object so that other
      // events can be processed without blocking completely.

      if (index < objects.length) {
        setTimeout(() => iterate(index + 1));
      } else {
        return;
      }

      const { grpc, object } = Serialize.batchObject<T>(
        collection,
        objects[index],
        requiresInsertFix,
        tenant
      );
      objs.push(grpc);
      batch.push(object);
    };

    const waitFor = () => {
      const poll = (resolve: (value: null) => void) => {
        if (objs.length < objects.length) {
          setTimeout(() => poll(resolve), 500);
        } else {
          resolve(null);
        }
      };
      return new Promise(poll);
    };

    iterate(0);

    return waitFor().then(() => {
      return { batch: batch, mapped: objs };
    });
  };

  public static batchReference = (ref: BatchReference) => {
    const beacon = `weaviate://localhost/${ref.fromObjectCollection}/${ref.fromObjectUuid}/${ref.fromPropertyName}`;
    return {
      grpc: BatchReferenceGRPC.fromPartial({
        fromCollection: ref.fromObjectCollection,
        fromUuid: ref.fromObjectUuid,
        toCollection: ref.toObjectCollection,
        toUuid: ref.toObjectUuid,
        name: ref.fromPropertyName,
        tenant: ref.tenant,
      }),
      beacon,
    };
  };

  public static tenants<T, M>(tenants: T[], mapper: (tenant: T) => M): M[][] {
    const mapped: M[][] = [];
    const batches = Math.ceil(tenants.length / 100);
    for (let i = 0; i < batches; i++) {
      const batch = tenants.slice(i * 100, (i + 1) * 100);
      mapped.push(batch.map(mapper));
    }
    return mapped;
  }

  public static tenantCreate<T extends TenantBC | TenantCreate>(
    tenant: T
  ): {
    name: string;
    activityStatus?: 'HOT' | 'COLD';
  } {
    let activityStatus: 'HOT' | 'COLD' | undefined;
    switch (tenant.activityStatus) {
      case 'ACTIVE':
        activityStatus = 'HOT';
        break;
      case 'INACTIVE':
        activityStatus = 'COLD';
        break;
      case 'HOT':
      case 'COLD':
      case undefined:
        activityStatus = tenant.activityStatus;
        break;
      case 'FROZEN':
        throw new WeaviateInvalidInputError(
          'Invalid activity status. Please provide one of the following: ACTIVE, INACTIVE, HOT, COLD.'
        );
      default:
        throw new WeaviateInvalidInputError(
          'Invalid activity status. Please provide one of the following: ACTIVE, INACTIVE, HOT, COLD.'
        );
    }
    return {
      name: tenant.name,
      activityStatus,
    };
  }

  public static tenantUpdate<T extends TenantBC | TenantUpdate>(
    tenant: T
  ): { name: string; activityStatus: 'HOT' | 'COLD' | 'FROZEN' } {
    let activityStatus: 'HOT' | 'COLD' | 'FROZEN';
    switch (tenant.activityStatus) {
      case 'ACTIVE':
        activityStatus = 'HOT';
        break;
      case 'INACTIVE':
        activityStatus = 'COLD';
        break;
      case 'OFFLOADED':
        activityStatus = 'FROZEN';
        break;
      case 'HOT':
      case 'COLD':
      case 'FROZEN':
        activityStatus = tenant.activityStatus;
        break;
      default:
        throw new WeaviateInvalidInputError(
          'Invalid activity status. Please provide one of the following: ACTIVE, INACTIVE, HOT, COLD, OFFLOADED.'
        );
    }
    return {
      name: tenant.name,
      activityStatus,
    };
  }
}

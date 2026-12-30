import { definitions, operations } from './schema.js';

type Override<T1, T2> = Omit<T1, keyof T2> & T2;
type DefaultProperties = { [key: string]: unknown };

export type WeaviateObject<T = DefaultProperties> = Override<definitions['Object'], { properties?: T }>;
export type WeaviateObjectsList = definitions['ObjectsListResponse'];
export type WeaviateObjectsGet = definitions['ObjectsGetResponse'];
export type Reference = definitions['SingleRef'];
export type WeaviateError = definitions['ErrorResponse'];
export type Properties = definitions['PropertySchema'];
export type Property = definitions['Property'];
export type DataObject = definitions['Object'];
// Backup
export type BackupCreateRequest = definitions['BackupCreateRequest'];
export type BackupCreateResponse = definitions['BackupCreateResponse'];
export type BackupCreateStatusResponse = definitions['BackupCreateStatusResponse'];
export type BackupListResponse = definitions['BackupListResponse'];
export type BackupRestoreRequest = definitions['BackupRestoreRequest'];
export type BackupRestoreResponse = definitions['BackupRestoreResponse'];
export type BackupRestoreStatusResponse = definitions['BackupRestoreStatusResponse'];
export type BackupConfig = definitions['BackupConfig'];
export type RestoreConfig = definitions['RestoreConfig'];
export type WeaviateBackupStatus =
  | BackupCreateStatusResponse['status']
  | BackupRestoreStatusResponse['status'];
// Batch
export type BatchDelete = definitions['BatchDelete'];
export type BatchDeleteResponse = definitions['BatchDeleteResponse'];
export type BatchRequest = {
  fields?: ('ALL' | 'class' | 'schema' | 'id' | 'creationTimeUnix')[];
  objects?: WeaviateObject<any>[];
};
export type BatchReference = definitions['BatchReference'];
export type BatchReferenceResponse = definitions['BatchReferenceResponse'];
// C11y: the v1.41 schema dropped these definitions, so they are kept here for the v2 c11y API.
type C11yNearestNeighbors = { word?: string; distance?: number }[];
export type C11yWordsResponse = {
  concatenatedWord?: {
    concatenatedWord?: string;
    singleWords?: unknown[];
    concatenatedVector?: definitions['C11yVector'];
    concatenatedNearestNeighbors?: C11yNearestNeighbors;
  };
  individualWords?: {
    word?: string;
    present?: boolean;
    info?: { vector?: definitions['C11yVector']; nearestNeighbors?: C11yNearestNeighbors };
  }[];
};
export type C11yExtension = { concept?: string; definition?: string; weight?: number };
// Classifications
export type Classification = definitions['Classification'];
// GraphQL
export type WhereFilter = definitions['WhereFilter'];
// Schema
// This PR upstream https://github.com/weaviate/weaviate/pull/11214 removes asyncEnabled parameter,
// but the server continues to emit it for backwards compatibility.
// We can't change the auto-generated schema.js file, so we'll just extend it here.
export type WeaviateSchema = definitions['Schema'];
export type WeaviateReplicationConfig = definitions['Class']['replicationConfig'] & { asyncEnabled: boolean };
export type WeaviateClass = Omit<definitions['Class'], 'replicationConfig'> & {
  replicationConfig?: WeaviateReplicationConfig;
};
export type WeaviateProperty = definitions['Property'];
export type WeaviateNestedProperty = definitions['NestedProperty'];
export type ShardStatus = definitions['ShardStatus'];
export type ShardStatusList = definitions['ShardStatusList'];
export type Tenant = definitions['Tenant'];
export type TenantActivityStatus = Tenant['activityStatus'];
export type WeaviateModuleConfig = WeaviateClass['moduleConfig'];
export type WeaviateInvertedIndexConfig = WeaviateClass['invertedIndexConfig'];
export type WeaviateBM25Config = definitions['BM25Config'];
export type WeaviateStopwordConfig = definitions['StopwordConfig'];
export type WeaviateMultiTenancyConfig = WeaviateClass['multiTenancyConfig'];
export type WeaviateObjectTTLConfig = WeaviateClass['objectTtlConfig'];
export type WeaviateShardingConfig = WeaviateClass['shardingConfig'];
// Omit the v1.41 per_node_status, which `config.getShards` does not map and would otherwise become required.
export type WeaviateShardStatus = Omit<definitions['ShardStatusGetResponse'], 'per_node_status'>;
export type WeaviateVectorIndexConfig = WeaviateClass['vectorIndexConfig'];
export type WeaviateVectorsConfig = WeaviateClass['vectorConfig'];
export type WeaviateVectorConfig = definitions['VectorConfig'];
export type WeaviateDropPropertyIndexName =
  operations['schema.objects.properties.delete']['parameters']['path']['indexName'];
export type WeaviateIndexStatusResponse = definitions['IndexStatusResponse'];
export type WeaviateIndexUpdateResponse = definitions['IndexUpdateResponse'];
export type WeaviateAsyncReplicationConfig = definitions['ReplicationAsyncConfig'];
// Nodes
export type NodesStatusResponse = definitions['NodesStatusResponse'];
export type NodeStats = definitions['NodeStats'];
export type BatchStats = definitions['BatchStats'];
export type NodeShardStatus = definitions['NodeShardStatus'];
// Meta
export type Meta = definitions['Meta'];
// RBAC
export type Role = definitions['Role'];
export type Permission = definitions['Permission'];
export type Action = definitions['Permission']['action'];
export type WeaviateUser = definitions['UserOwnInfo'];
export type WeaviateDBUser = definitions['DBUserInfo'];
export type WeaviateDBUserCreateRequest = NonNullable<operations['createUser']['parameters']['body']['body']>;
export type WeaviateDBUserExpirationRequest = operations['setUserExpiration']['parameters']['body']['body'];
export type WeaviateUserType = definitions['UserTypeOutput'];
export type WeaviateGroupType = definitions['GroupType'];
export type WeaviateGroupAssignment = operations['getGroupsForRole']['responses']['200']['schema'][0];
export type WeaviateUserTypeInternal = definitions['UserTypeInput'];
export type WeaviateUserTypeDB = definitions['DBUserInfo']['dbUserType'];
export type WeaviateAssignedUser = operations['getUsersForRole']['responses']['200']['schema'][0];
// Cluster
export type WeaviateShardingState = definitions['ReplicationShardingState'];
export type WeaviateReplicationType = definitions['ReplicationReplicateDetailsReplicaResponse']['type'];
export type WeaviateReplicateRequest = definitions['ReplicationReplicateReplicaRequest'];
export type WeaviateReplicateResponse = definitions['ReplicationReplicateReplicaResponse'];
export type WeaviateReplicationResponse = definitions['ReplicationReplicateDetailsReplicaResponse'];
// Alias
export type WeaviateAlias = definitions['Alias'];
export type WeaviateAliasResponse = {
  aliases?: Required<Exclude<definitions['AliasResponse']['aliases'], undefined>[0]>[] | undefined;
};
// Tokenize
export type WeaviateTokenizeResponse = definitions['TokenizeResponse'];
export type WeaviateTextAnalyzerConfig = definitions['TextAnalyzerConfig'];
export type WeaviateTokenizeRequest = definitions['TokenizeRequest'];
export type WeaviateTokenization = definitions['TokenizeRequest']['tokenization'];
export type WeaviatePropertyTokenizeRequest = definitions['PropertyTokenizeRequest'];

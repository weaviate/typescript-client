import { WeaviateBackupStatus } from '../openapi/types.js';
import { Backend, BackupCompressionLevel } from '../v2/index.js';

/** The status of a backup operation */
export type BackupStatus = NonNullable<WeaviateBackupStatus>;

/** The status of a backup operation */
export type BackupStatusReturn = {
  /** The ID of the backup */
  id: string;
  /** The error message if the backup failed */
  error?: string;
  /** The path to the backup */
  path: string;
  /** The status of the backup */
  status: BackupStatus;
  /** Size of the backup in Gibs */
  size?: number;
  /** The ID of the base backup an incremental backup was built on. */
  incrementalBaseBackupId?: string;
};

/** The return type of a backup creation or restoration operation */
export type BackupReturn = BackupStatusReturn & {
  /** The backend to which the backup was created or restored */
  backend: Backend;
  /** The collections that were included in the backup */
  collections: string[];
  /** Timestamp when the backup process started  */
  startedAt?: Date;
  /** Timestamp when the backup process completed (successfully or with failure) */
  completedAt?: Date;
};

/** Configuration options available when creating a backup */
export type BackupConfigCreate = {
  /** Deprecated: This parameter no longer has any effect. (The size of the chunks to use for the backup.) */
  chunkSize?: number;
  /** The standard of compression to use for the backup. */
  compressionLevel?: BackupCompressionLevel;
  /** The percentage of CPU to use for the backup creation job. */
  cpuPercentage?: number;
  /**
   * Archive in-sync replicated shards once instead of on every replica. Requires Weaviate 1.40.0.
   * The server needs async replication, `BACKUP_DEDUPE_ENABLED=true` and a license key.
   */
  dedupeReplicas?: boolean;
  /**
   * Whole seconds, 1 to 600. When omitted, the server's `BACKUP_DEDUPE_CONVERGENCE_TIMEOUT` applies. Only used with `dedupeReplicas`.
   */
  dedupeConvergenceTimeoutSeconds?: number;
};

/** Configuration options available when restoring a backup */
export type BackupConfigRestore = {
  /** The percentage of CPU to use for the backuop restoration job. */
  cpuPercentage?: number;
  /** Allows overwriting the collection alias if there is a conflict. */
  overwriteAlias?: boolean;
};

/** A custom filesystem path or cloud storage bucket and prefix. */
export type BackupLocation = {
  /** Bucket or container name for cloud storage. */
  bucket?: string;
  /** Filesystem directory or key prefix within the bucket. */
  path?: string;
};

/** Identifies a backup for status checks, creation, restoration and cancellation. */
export type BackupStatusArgs = {
  /** The ID of the backup. */
  backupId: string;
  /** The backend to use for the backup. */
  backend: Backend;
  /** Override the default location (Weaviate 1.27.2+). Use the same bucket or path for subsequent requests. */
  location?: BackupLocation;
};

/** The arguments required to create and restore backups. */
export type BackupArgs<C extends BackupConfigCreate | BackupConfigRestore> = BackupStatusArgs & {
  /** The collections to include in the backup. */
  includeCollections?: string[];
  /** The collections to exclude from the backup. */
  excludeCollections?: string[];
  /** Whether to wait for the backup to complete. */
  waitForCompletion?: boolean;
  /** The configuration options for the backup. */
  config?: C;
};

/** The arguments required to create a backup. */
export type BackupCreateArgs = BackupArgs<BackupConfigCreate> & {
  /** The ID of an existing backup to build a file-based incremental backup on. */
  incrementalBaseBackupId?: string;
  /**
   * The RBAC roles to include. Accepts `*` and `?` wildcards. Built-in roles cannot be selected.
   * Omit to back up all roles. Pass `[]` to back up none. Requires Weaviate 1.40.0.
   */
  includeRoles?: string[];
  /**
   * The dynamic DB users to include. Accepts `*` and `?` wildcards.
   * Omit to back up all users. Pass `[]` to back up none. Requires Weaviate 1.40.0.
   */
  includeUsers?: string[];
};

/** The arguments required to cancel a backup. */
export type BackupCancelArgs = BackupStatusArgs & {
  /** The type of operation to cancel (backup creation or restoration). Defaults to 'create'. */
  operation?: 'create' | 'restore';
};

/** The options available when listing backups. */
export type ListBackupOptions = {
  startedAtAsc?: boolean;
};

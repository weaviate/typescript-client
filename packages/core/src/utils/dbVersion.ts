import ConnectionGQL from '../connection/gql.js';
import MetaGetter from '../v2/misc/metaGetter.js';

export class DbVersionSupport {
  private dbVersionProvider: VersionProvider;

  constructor(dbVersionProvider: VersionProvider) {
    this.dbVersionProvider = dbVersionProvider;
  }

  getVersion = () => this.dbVersionProvider.getVersion();

  supportsClassNameNamespacedEndpointsPromise() {
    return this.dbVersionProvider
      .getVersion()
      .then((version) => version.show())
      .then((version) => ({
        version: version,
        supports: this.supportsClassNameNamespacedEndpoints(version),
        warns: {
          deprecatedNonClassNameNamespacedEndpointsForObjects: () =>
            console.warn(
              `Usage of objects paths without className is deprecated in Weaviate ${version}. Please provide className parameter`
            ),
          deprecatedNonClassNameNamespacedEndpointsForReferences: () =>
            console.warn(
              `Usage of references paths without className is deprecated in Weaviate ${version}. Please provide className parameter`
            ),
          deprecatedNonClassNameNamespacedEndpointsForBeacons: () =>
            console.warn(
              `Usage of beacons paths without className is deprecated in Weaviate ${version}. Please provide className parameter`
            ),
          deprecatedWeaviateTooOld: () =>
            console.warn(
              `Usage of weaviate ${version} is deprecated. Please consider upgrading to the latest version. See https://www.weaviate.io/developers/weaviate for details.`
            ),
          notSupportedClassNamespacedEndpointsForObjects: () =>
            console.warn(
              `Usage of objects paths with className is not supported in Weaviate ${version}. className parameter is ignored`
            ),
          notSupportedClassNamespacedEndpointsForReferences: () =>
            console.warn(
              `Usage of references paths with className is not supported in Weaviate ${version}. className parameter is ignored`
            ),
          notSupportedClassNamespacedEndpointsForBeacons: () =>
            console.warn(
              `Usage of beacons paths with className is not supported in Weaviate ${version}. className parameter is ignored`
            ),
          notSupportedClassParameterInEndpointsForObjects: () =>
            console.warn(
              `Usage of objects paths with class query parameter is not supported in Weaviate ${version}. class query parameter is ignored`
            ),
        },
      }));
  }

  // >= 1.14
  supportsClassNameNamespacedEndpoints(version?: string) {
    if (typeof version === 'string') {
      const versionNumbers = version.split('.');
      if (versionNumbers.length >= 2) {
        const major = parseInt(versionNumbers[0], 10);
        const minor = parseInt(versionNumbers[1], 10);
        return (major == 1 && minor >= 14) || major >= 2;
      }
    }
    return false;
  }

  private errorMessage = (feature: string, current: string, required: string) =>
    `${feature} is not supported with Weaviate version v${current}. Please use version v${required} or higher.`;

  supportsCompatibleGrpcService = () =>
    this.dbVersionProvider.getVersion().then((version) => {
      return {
        version: version,
        supports: version.isAtLeast(1, 27, 0),
        message: this.errorMessage('The gRPC API', version.show(), '1.27.0'),
      };
    });

  requiresNamedVectorsInsertFix = () => {
    return this.dbVersionProvider.getVersion().then((version) => {
      return {
        version: version,
        supports:
          (version.isAtLeast(1, 24, 0) && version.isLowerThan(1, 24, 26)) ||
          (version.isAtLeast(1, 25, 0) && version.isLowerThan(1, 25, 22)) ||
          (version.isAtLeast(1, 26, 0) && version.isLowerThan(1, 26, 8)) ||
          (version.isAtLeast(1, 27, 0) && version.isLowerThan(1, 27, 1)),
        message: this.errorMessage(
          'Named vectors insert fix',
          version.show(),
          '1.24.0 <= x < 1.24.26, 1.25.0 <= x < 1.25.22, 1.26.0 <= x < 1.26.8, 1.27.0 <= x < 1.27.1'
        ),
      };
    });
  };

  supportsTenantGetRESTMethod = () =>
    this.dbVersionProvider.getVersion().then((version) => ({
      version: version,
      supports: version.isAtLeast(1, 28, 0),
      message: this.errorMessage('Tenant get method over REST', version.show(), '1.28.0'),
    }));

  supportsAggregateGRPC = () => {
    return this.dbVersionProvider.getVersion().then((version) => {
      return {
        version: version,
        supports: version.isAtLeast(1, 29, 0),
        message: this.errorMessage('Aggregate gRPC method', version.show(), '1.29.0'),
      };
    });
  };

  supportsVectorsFieldInGRPC = () => {
    return this.dbVersionProvider.getVersion().then((version) => {
      return {
        version: version,
        supports: version.isAtLeast(1, 29, 0),
        message: undefined,
      };
    });
  };

  supportsSingleGrouped = () =>
    this.dbVersionProvider.getVersion().then((version) => ({
      version,
      supports:
        (version.isAtLeast(1, 27, 14) && version.isLowerThan(1, 28, 0)) ||
        (version.isAtLeast(1, 28, 8) && version.isLowerThan(1, 29, 0)) ||
        (version.isAtLeast(1, 29, 0) && version.isLowerThan(1, 30, 0)) ||
        version.isAtLeast(1, 30, 0),
      message: this.errorMessage('Single/Grouped fields in gRPC', version.show(), '1.30.0'),
    }));

  supportsGenerativeConfigRuntime = () =>
    this.dbVersionProvider.getVersion().then((version) => ({
      version,
      supports: version.isAtLeast(1, 30, 0),
      message: this.errorMessage('Generative config runtime', version.show(), '1.30.0'),
    }));

  supportsServerSideBatching = () =>
    this.dbVersionProvider.getVersion().then((version) => ({
      version,
      supports: version.isAtLeast(1, 36, 0),
      message: this.errorMessage('Server-side batching', version.show(), '1.36.0'),
    }));

  supportsTokenize = () =>
    this.dbVersionProvider.getVersion().then((version) => ({
      version,
      supports: version.isAtLeast(1, 37, 0),
      message: this.errorMessage('Tokenize endpoint', version.show(), '1.37.0'),
    }));

  supportsTokenizeStopwords = () =>
    this.dbVersionProvider.getVersion().then((version) => ({
      version,
      supports: version.isAtLeast(1, 37, 2),
      message: this.errorMessage('Tokenize endpoint stopwords / stopwordPresets', version.show(), '1.37.2'),
    }));

  supportsIncrementalBackups = () =>
    this.dbVersionProvider.getVersion().then((version) => ({
      version,
      supports: version.isAtLeast(1, 37, 0),
      message: this.errorMessage('Incremental backups', version.show(), '1.37.0'),
    }));

  supportsBackupLocation = () =>
    this.dbVersionProvider.getVersion().then((version) => ({
      version,
      supports: version.isAtLeast(1, 27, 2),
      message: this.errorMessage('Custom backup locations', version.show(), '1.27.2'),
    }));

  supportsBackupRoleAndUserSelection = () =>
    this.dbVersionProvider.getVersion().then((version) => ({
      version,
      supports: version.isAtLeast(1, 40, 0),
      message: this.errorMessage('Backup includeRoles / includeUsers', version.show(), '1.40.0'),
    }));

  supportsBackupDedupeReplicas = () =>
    this.dbVersionProvider.getVersion().then((version) => ({
      version,
      supports: version.isAtLeast(1, 40, 0),
      message: this.errorMessage('Backup dedupeReplicas', version.show(), '1.40.0'),
    }));

  supportsServerSideDefaultVectorIndexType = () =>
    this.dbVersionProvider.getVersion().then((version) => ({
      version,
      supports: version.isAtLeast(1, 37, 5),
      message: undefined,
    }));

  supportsUserExpiration = () =>
    this.dbVersionProvider.getVersion().then((version) => ({
      version,
      supports: version.isAtLeast(1, 41, 0),
      message: this.errorMessage('DB user expiration', version.show(), '1.41.0'),
    }));
}

const EMPTY_VERSION = '';

export interface VersionProvider {
  getVersionString(): Promise<string>;
  getVersion(): Promise<DbVersion>;
}

export class DbVersionProvider implements VersionProvider {
  private versionPromise?: Promise<DbVersion>;
  private versionStringGetter: () => Promise<string>;

  constructor(versionStringGetter: () => Promise<string>) {
    this.versionStringGetter = versionStringGetter;
    this.versionPromise = undefined;
  }

  getVersionString(): Promise<string> {
    return this.getVersion().then((version) => version.show());
  }

  getVersion(): Promise<DbVersion> {
    if (this.versionPromise) {
      return this.versionPromise;
    }
    return this.versionStringGetter().then((version) => this.cache(version));
  }

  refresh(force = false): Promise<boolean> {
    if (force || !this.versionPromise) {
      this.versionPromise = undefined;
      return this.versionStringGetter()
        .then((version) => this.cache(version))
        .then(() => Promise.resolve(true));
    }
    return Promise.resolve(false);
  }

  cache(version: string): Promise<DbVersion> {
    if (version === EMPTY_VERSION) {
      return Promise.resolve(new DbVersion(0, 0, 0));
    }
    this.versionPromise = Promise.resolve(DbVersion.fromString(version));
    return this.versionPromise;
  }
}

export function initDbVersionProvider(conn: ConnectionGQL) {
  const metaGetter = new MetaGetter(conn);
  const versionGetter = () => {
    return metaGetter.do().then((result) => (result.version ? result.version : ''));
  };
  return new DbVersionProvider(versionGetter);
}

export class DbVersion {
  private major: number;
  private minor: number;
  private patch?: number;

  constructor(major: number, minor: number, patch?: number) {
    this.major = major;
    this.minor = minor;
    this.patch = patch;
  }

  static fromString = (version: string) => {
    // CI image tags may append an architecture suffix (for example: 1.37.5.amd64).
    // Strip that suffix before semver parsing.
    const normalizedVersion = version.replace(/\.(amd64|arm64|x86_64)$/, '');

    let regex = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
    let match = normalizedVersion.match(regex);
    if (match) {
      const [_, major, minor, patch] = match;
      return new DbVersion(parseInt(major, 10), parseInt(minor, 10), parseInt(patch, 10));
    }

    regex = /^v?(\d+)\.(\d+)$/;
    match = normalizedVersion.match(regex);
    if (match) {
      const [_, major, minor] = match;
      return new DbVersion(parseInt(major, 10), parseInt(minor, 10));
    }

    throw new Error(`Invalid version string: ${version}`);
  };

  private checkNumber = (num: number) => {
    if (!Number.isSafeInteger(num)) {
      throw new Error(`Invalid number: ${num}`);
    }
  };

  show = () =>
    this.major === 0 && this.major === this.minor && this.minor === this.patch
      ? ''
      : `${this.major}.${this.minor}${this.patch !== undefined ? `.${this.patch}` : ''}`;

  isAtLeast = (major: number, minor: number, patch?: number) => {
    this.checkNumber(major);
    this.checkNumber(minor);

    if (this.major > major) return true;
    if (this.major < major) return false;

    if (this.minor > minor) return true;
    if (this.minor < minor) return false;

    if (this.patch !== undefined && patch !== undefined && this.patch >= patch) {
      this.checkNumber(patch);
      return true;
    }
    return false;
  };

  isLowerThan = (major: number, minor: number, patch: number) => !this.isAtLeast(major, minor, patch);
}

import { BackupStatus } from '@weaviate/core';
import { BackupCreateArgs } from '@weaviate/core/backup/types';
import { WeaviateBackupCanceled, WeaviateUnsupportedFeatureError } from '@weaviate/core/errors';
import {
  HealthCheckRequest,
  HealthCheckResponse,
  HealthCheckResponse_ServingStatus,
  HealthDefinition,
  HealthServiceImplementation,
} from '@weaviate/core/proto/google/health/v1/health';
import { BackupCreateResponse, BackupCreateStatusResponse, BackupRestoreResponse } from '@weaviate/core/v2';
import weaviate, { WeaviateClient } from '@weaviate/node';
import express, { Response } from 'express';
import { Server as HttpServer } from 'http';
import { Server as GrpcServer, createServer } from 'nice-grpc';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const BACKUP_ID = 'test-backup-123';
const BACKEND = 'filesystem';

class CancelMock {
  private grpc: GrpcServer;
  private http: HttpServer;
  static status: BackupStatus;

  constructor(grpc: GrpcServer, http: HttpServer) {
    this.grpc = grpc;
    this.http = http;
  }

  public static use = async (version: string, httpPort: number, grpcPort: number) => {
    const httpApp = express();
    // Meta endpoint required for client instantiation
    httpApp.get('/v1/meta', (req, res) => res.send({ version }));

    // Backup cancellation endpoint
    httpApp.delete(`/v1/backups/${BACKEND}/${BACKUP_ID}`, (req, res) => {
      CancelMock.status = 'CANCELED';
      res.send();
    });
    // Restore cancellation endpoint
    httpApp.delete(`/v1/backups/${BACKEND}/${BACKUP_ID}/restore`, (req, res) => {
      CancelMock.status = 'CANCELED';
      res.send();
    });

    // Backup creation endpoint
    httpApp.post(`/v1/backups/${BACKEND}`, (req, res: Response<BackupCreateResponse, any>) => {
      CancelMock.status = 'STARTED';
      res.send({
        id: BACKUP_ID,
        backend: BACKEND,
        path: 'path/to/backup',
        status: CancelMock.status,
      });
    });
    // Backup creation status endpoint
    httpApp.get(
      `/v1/backups/${BACKEND}/${BACKUP_ID}`,
      (req, res: Response<BackupCreateStatusResponse, any>) =>
        res.send({
          id: BACKUP_ID,
          backend: BACKEND,
          path: 'path/to/backup',
          status: CancelMock.status,
        })
    );

    // Backup restoration endpoint
    httpApp.post(
      `/v1/backups/${BACKEND}/${BACKUP_ID}/restore`,
      (req, res: Response<BackupRestoreResponse, any>) => {
        CancelMock.status = 'STARTED';
        res.send({
          id: BACKUP_ID,
          backend: BACKEND,
          path: 'path/to/backup',
          status: CancelMock.status,
        });
      }
    );
    // Backup restoration status endpoint
    httpApp.get(
      `/v1/backups/${BACKEND}/${BACKUP_ID}/restore`,
      (req, res: Response<BackupRestoreResponse, any>) =>
        res.send({
          id: BACKUP_ID,
          backend: BACKEND,
          path: 'path/to/backup',
          status: CancelMock.status,
        })
    );

    // gRPC health check required for client instantiation
    const healthMockImpl: HealthServiceImplementation = {
      check: (request: HealthCheckRequest): Promise<HealthCheckResponse> =>
        Promise.resolve(HealthCheckResponse.create({ status: HealthCheckResponse_ServingStatus.SERVING })),
      watch: vi.fn(),
    };

    const grpc = createServer();
    grpc.add(HealthDefinition, healthMockImpl);

    httpApp.on('error', (error) => console.error('HTTP Server Error:', error));

    await grpc.listen(`localhost:${grpcPort}`);
    const http = await httpApp.listen(httpPort);
    return new CancelMock(grpc, http);
  };

  public close = () => Promise.all([this.http.close(), this.grpc.shutdown()]);
}

describe('Mock testing of backup cancellation', () => {
  let client: WeaviateClient;
  let mock: CancelMock;

  beforeAll(async () => {
    mock = await CancelMock.use('1.27.0', 8912, 8913);
    client = await weaviate.connectToLocal({ port: 8912, grpcPort: 8913 });
  });

  it('should throw while waiting for creation if backup is cancelled in the meantime', async () => {
    const promise = client.backup
      .create({
        backupId: BACKUP_ID,
        backend: BACKEND,
        waitForCompletion: true,
      })
      .catch((err) => expect(err).toBeInstanceOf(WeaviateBackupCanceled));
    await new Promise((resolve) => setTimeout(resolve, 1000)); // wait for backup creation to start before cancelling
    const deleted = await client.backup.cancel({ backupId: BACKUP_ID, backend: BACKEND });
    expect(deleted).toBe(true);
    return promise;
  });

  it('should return true if creation cancellation was successful', async () => {
    const success = await client.backup.cancel({
      backupId: BACKUP_ID,
      backend: BACKEND,
      operation: 'create',
    });
    expect(success).toBe(true);
  });

  it('should return false if creation backup does not exist', async () => {
    const success = await client.backup.cancel({ backupId: `${BACKUP_ID}-unknown`, backend: BACKEND });
    expect(success).toBe(false);
  });

  it('should start a restore process without waiting', async () => {
    const response = await client.backup.restore({
      backupId: BACKUP_ID,
      backend: BACKEND,
      waitForCompletion: false,
    });
    expect(response).toEqual({
      id: BACKUP_ID,
      backend: BACKEND,
      path: 'path/to/backup',
      status: 'STARTED',
      collections: [],
    });
  });

  it('should return true if restore cancellation was successful', async () => {
    const success = await client.backup.cancel({
      backupId: BACKUP_ID,
      backend: BACKEND,
      operation: 'restore',
    });
    expect(success).toBe(true);
  });

  it('should return false if restore backup does not exist', async () => {
    const success = await client.backup.cancel({
      backupId: `${BACKUP_ID}-unknown`,
      backend: BACKEND,
      operation: 'restore',
    });
    expect(success).toBe(false);
  });

  afterAll(() => mock.close());
});

describe('Mock testing of the backup create request body', () => {
  type Mock = { client: WeaviateClient; bodies: any[]; close: () => Promise<unknown> };

  const useCreateMock = async (version: string, httpPort: number, grpcPort: number): Promise<Mock> => {
    const bodies: any[] = [];
    const httpApp = express();
    httpApp.use(express.json());
    httpApp.get('/v1/meta', (req, res) => res.send({ version }));
    httpApp.post(`/v1/backups/${BACKEND}`, (req, res: Response<BackupCreateResponse, any>) => {
      bodies.push(req.body);
      res.send({ id: req.body.id, backend: BACKEND, path: 'path/to/backup', status: 'STARTED' });
    });
    const grpc = createServer();
    grpc.add(HealthDefinition, {
      check: () =>
        Promise.resolve(HealthCheckResponse.create({ status: HealthCheckResponse_ServingStatus.SERVING })),
      watch: vi.fn(),
    });
    await grpc.listen(`localhost:${grpcPort}`);
    const http = httpApp.listen(httpPort);
    const client = await weaviate.connectToLocal({ port: httpPort, grpcPort });
    return { client, bodies, close: () => Promise.all([http.close(), grpc.shutdown()]) };
  };

  const base = { backupId: BACKUP_ID, backend: BACKEND } as const;

  describe('on a server that supports the options', () => {
    let mock: Mock;
    beforeAll(async () => {
      mock = await useCreateMock('1.40.0', 8930, 8931);
    });
    afterAll(() => mock.close());

    it.each<{ name: string; args: Partial<BackupCreateArgs>; want: Record<string, unknown> }>([
      {
        name: 'sends explicitly empty selectors',
        args: { includeRoles: [], includeUsers: [] },
        want: { id: BACKUP_ID, includeRoles: [], includeUsers: [] },
      },
      {
        name: 'sends selectors and dedupe options',
        args: {
          includeRoles: ['reader-*'],
          includeUsers: ['alice', 'bob'],
          config: { dedupeReplicas: true, dedupeConvergenceTimeoutSeconds: 30 },
        },
        want: {
          id: BACKUP_ID,
          includeRoles: ['reader-*'],
          includeUsers: ['alice', 'bob'],
          config: { dedupeReplicas: true, dedupeConvergenceTimeoutSeconds: 30 },
        },
      },
    ])('$name', async ({ args, want }) => {
      await mock.client.backup.create({ ...base, ...args });
      expect(mock.bodies.pop()).toStrictEqual(want);
    });
  });

  describe('on a server older than 1.40.0', () => {
    let mock: Mock;
    beforeAll(async () => {
      mock = await useCreateMock('1.39.0', 8932, 8933);
    });
    afterAll(() => mock.close());

    it.each<{ name: string; args: Partial<BackupCreateArgs> }>([
      { name: 'includeRoles', args: { includeRoles: [] } },
      { name: 'dedupeReplicas', args: { config: { dedupeReplicas: true } } },
    ])('rejects $name', async ({ args }) => {
      await expect(mock.client.backup.create({ ...base, ...args })).rejects.toThrow(
        WeaviateUnsupportedFeatureError
      );
      expect(mock.bodies).toHaveLength(0);
    });

    it('accepts a request with the options unset', async () => {
      await mock.client.backup.create({ ...base, config: { cpuPercentage: 50 } });
      expect(mock.bodies.pop()).toStrictEqual({ id: BACKUP_ID, config: { CPUPercentage: 50 } });
    });
  });
});

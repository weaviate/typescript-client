import type { BackupLocation } from '../../backup/types.js';

export function backupLocationQuery(location?: BackupLocation): string {
  if (!location) return '';
  const query = new URLSearchParams();
  if (location.bucket !== undefined) query.set('bucket', location.bucket);
  if (location.path !== undefined) query.set('path', location.path);
  return query.size ? `?${query}` : '';
}

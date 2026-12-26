import type { BreakLog } from '../types';
import { loadBreakLogs, putBreakLog } from './db';

export interface SyncResult {
  syncedCount: number;
  failed: boolean;
  reason?: string;
}

/**
 * Sends all pending break logs to the mock server (/api/logs).
 * Deduplicated on the server by log ID; newer revisions (such as a late GPS fix)
 * update the existing record safely.
 */
export async function syncPendingLogs(): Promise<SyncResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { syncedCount: 0, failed: false, reason: 'offline' };
  }

  const allLogs = await loadBreakLogs();
  const pending = allLogs.filter((log) => log.syncStatus === 'pending');

  if (pending.length === 0) {
    return { syncedCount: 0, failed: false };
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch('/api/logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ logs: pending }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return { syncedCount: 0, failed: true, reason: `HTTP ${response.status}` };
    }

    const syncedAt = new Date().toISOString();
    const freshLogs = await loadBreakLogs();
    const freshById = new Map<string, BreakLog>(freshLogs.map((l) => [l.id, l]));

    let syncedCount = 0;
    for (const sent of pending) {
      const current = freshById.get(sent.id);
      if (!current) continue;

      // Only mark synced if no newer local edit (e.g. late GPS fix) occurred mid-flight.
      if (current.revision === sent.revision && current.updatedAt === sent.updatedAt) {
        await putBreakLog({
          ...current,
          syncStatus: 'synced',
          syncedAt,
        });
        syncedCount += 1;
      }
    }

    return { syncedCount, failed: false };
  } catch (err) {
    return {
      syncedCount: 0,
      failed: true,
      reason: err instanceof Error ? err.message : 'Network error',
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

import http from 'node:http';

const PORT = Number(process.env.PORT || 3001);

/**
 * In-memory store keyed by break log ID so repeated syncs are idempotent.
 * A late GPS fix updates an existing record when revision/updatedAt is newer.
 */
const logsById = new Map();

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function upsertLog(incoming) {
  if (!incoming || typeof incoming.id !== 'string' || !incoming.id.trim()) {
    return { status: 'invalid' };
  }
  const id = incoming.id.trim();
  const existing = logsById.get(id);
  const incomingRevision = Number(incoming.revision ?? 0);
  const incomingUpdated = Number(incoming.updatedAt ?? 0);

  if (!existing) {
    const stored = {
      ...incoming,
      id,
      syncStatus: 'synced',
      receivedAt: new Date().toISOString(),
      syncCount: 1,
    };
    logsById.set(id, stored);
    return { status: 'created', log: stored };
  }

  const existingRevision = Number(existing.revision ?? 0);
  const existingUpdated = Number(existing.updatedAt ?? 0);

  const hasNewerRevision = incomingRevision > existingRevision;
  const hasNewerTimestamp = incomingRevision === existingRevision && incomingUpdated > existingUpdated;
  const addsMissingLocation = !existing.location && Boolean(incoming.location);

  if (hasNewerRevision || hasNewerTimestamp || addsMissingLocation) {
    const updated = {
      ...existing,
      ...incoming,
      id,
      syncStatus: 'synced',
      receivedAt: existing.receivedAt,
      lastUpdatedReceivedAt: new Date().toISOString(),
      syncCount: (existing.syncCount || 1) + 1,
    };
    logsById.set(id, updated);
    return { status: 'updated', log: updated };
  }

  return { status: 'duplicate', log: existing };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);

  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {});
    return;
  }

  if (url.pathname === '/api/health' && req.method === 'GET') {
    sendJson(res, 200, { ok: true, count: logsById.size });
    return;
  }

  if (url.pathname === '/api/logs' && req.method === 'GET') {
    const logs = Array.from(logsById.values()).sort(
      (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime(),
    );
    sendJson(res, 200, { count: logs.length, logs });
    return;
  }

  if (url.pathname === '/api/logs' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const items = Array.isArray(body.logs) ? body.logs : body.id ? [body] : [];
      if (items.length === 0) {
        sendJson(res, 400, { error: 'Expected a break log object or { logs: [...] }' });
        return;
      }

      const results = {
        created: [],
        updated: [],
        duplicates: [],
        invalid: 0,
      };

      for (const item of items) {
        const outcome = upsertLog(item);
        if (outcome.status === 'created') results.created.push(outcome.log.id);
        else if (outcome.status === 'updated') results.updated.push(outcome.log.id);
        else if (outcome.status === 'duplicate') results.duplicates.push(outcome.log.id);
        else results.invalid += 1;
      }

      console.log(
        `[HeatShield mock server] POST /api/logs -> created:${results.created.length} updated:${results.updated.length} dup:${results.duplicates.length} total:${logsById.size}`,
      );

      sendJson(res, 200, {
        ok: true,
        total: logsById.size,
        ...results,
      });
    } catch (err) {
      sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid JSON' });
    }
    return;
  }

  if (url.pathname === '/api/logs' && req.method === 'DELETE') {
    logsById.clear();
    sendJson(res, 200, { ok: true, count: 0 });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`HeatShield mock sync server running at http://localhost:${PORT}`);
  console.log(`Endpoints: GET /api/logs | POST /api/logs | DELETE /api/logs | GET /api/health`);
});

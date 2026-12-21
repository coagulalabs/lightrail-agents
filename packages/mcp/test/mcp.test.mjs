import test from 'node:test';
import assert from 'node:assert/strict';
import { forward } from '../dist/index.js';

test('forwards JSON-RPC and passes the key', async () => {
  let seen;
  const fetch = async (url, init) => { seen = { url, init }; return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { tools: [] } })); };
  const out = JSON.parse(await forward('{"jsonrpc":"2.0","id":1,"method":"tools/list"}', { fetch, apiKey: 'k', url: 'https://x/mcp' }));
  assert.deepEqual(out.result, { tools: [] });
  assert.equal(seen.url, 'https://x/mcp');
  assert.equal(seen.init.headers.authorization, 'Bearer k');
});

test('maps bare HTTP errors to JSON-RPC errors', async () => {
  const fetch = async () => new Response(JSON.stringify({ error: 'Rate limited' }), { status: 429 });
  const out = JSON.parse(await forward('{"jsonrpc":"2.0","id":7,"method":"tools/call"}', { fetch }));
  assert.equal(out.id, 7);
  assert.equal(out.error.message, 'Rate limited');
});

test('notifications get no reply, bad JSON gets a parse error, network failure is reported', async () => {
  const fetch = async () => new Response(null, { status: 202 });
  assert.equal(await forward('{"jsonrpc":"2.0","method":"notifications/initialized"}', { fetch }), null);
  assert.equal(JSON.parse(await forward('nope', { fetch })).error.code, -32700);
  const down = async () => { throw new Error('ECONNREFUSED'); };
  assert.match(JSON.parse(await forward('{"jsonrpc":"2.0","id":2,"method":"ping"}', { fetch: down })).error.message, /unreachable/);
});

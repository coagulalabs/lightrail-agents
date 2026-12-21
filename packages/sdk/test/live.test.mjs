// Hits the real LightRail endpoint. Run with: npm run test:live
import test from 'node:test';
import assert from 'node:assert/strict';
import { LightRailClient, getQuotesAction } from '../dist/index.js';
import { forward } from '../../mcp/dist/index.js';

const live = { skip: !process.env.LIGHTRAIL_LIVE && 'set LIGHTRAIL_LIVE=1' };

test('live: keyless quote USDC -> ETH on Base', live, async () => {
  const out = await getQuotesAction(new LightRailClient(), { fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '25' });
  assert.ok(out.quotes.length > 0, JSON.stringify(out));
  console.log(out.pair, '=>', out.quotes[0].expectedOut, 'via', out.quotes[0].route);
});

test('live: keyless cross-chain quote USDC Arbitrum -> Base', live, async () => {
  const out = await getQuotesAction(new LightRailClient(), { fromChainId: 42161, toChainId: 8453, fromToken: 'USDC', toToken: 'USDC', amount: '25' });
  assert.ok(out.quotes.length > 0, JSON.stringify(out));
  console.log(out.pair, '=>', out.quotes[0].expectedOut, 'via', out.quotes[0].route);
});

test('live: stdio bridge lists tools', live, async () => {
  const init = JSON.parse(await forward(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } } })));
  assert.ok(init.result?.serverInfo, JSON.stringify(init));
  const list = JSON.parse(await forward(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' })));
  const names = list.result.tools.map((t) => t.name);
  assert.ok(names.includes('lightrail_get_quotes'), names.join(','));
  console.log('tools:', names.length);
});

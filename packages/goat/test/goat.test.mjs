import test from 'node:test';
import assert from 'node:assert/strict';
import { lightrail } from '../dist/index.js';
import { mockLightRail } from '../../../test/mock.mjs';

const wallet = (sent) => ({
  getAddress: () => '0x3D852318080C79741A829bc4eDeC1Fd7CbC93aC7',
  getChain: () => ({ type: 'evm', id: 8453 }),
  sendTransaction: async (tx) => { sent.push(tx); return { hash: `0xg${sent.length}` }; },
});

test('GOAT plugin exposes four tools for EVM chains', () => {
  const p = lightrail({ fetch: mockLightRail().fetch });
  assert.equal(p.supportsChain({ type: 'evm', id: 8453 }), true);
  assert.equal(p.supportsChain({ type: 'solana' }), false);
  assert.deepEqual(p.getTools(wallet([])).map((t) => t.name), ['lightrail_get_quotes', 'lightrail_swap', 'lightrail_swap_link', 'lightrail_transfer_status']);
});

test('GOAT swap sends through the wallet', async () => {
  const sent = [];
  const tools = Object.fromEntries(lightrail({ fetch: mockLightRail().fetch, apiKey: 'k' }).getTools(wallet(sent)).map((t) => [t.name, t]));
  const out = await tools.lightrail_swap.execute({ fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '1' });
  assert.equal(out.txHash, '0xg2');
  assert.equal(sent.length, 2);
  const link = await tools.lightrail_swap_link.execute({ fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH' });
  assert.match(link.url, /chain=8453/);
});

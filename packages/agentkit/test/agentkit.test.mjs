import test from 'node:test';
import assert from 'node:assert/strict';
import { lightrailActionProvider } from '../dist/index.js';
import { mockLightRail } from '../../../test/mock.mjs';

const wallet = (sent) => ({
  getAddress: () => '0x3D852318080C79741A829bc4eDeC1Fd7CbC93aC7',
  getNetwork: () => ({ protocolFamily: 'evm', chainId: '8453', networkId: 'base-mainnet' }),
  sendTransaction: async (tx) => { sent.push(tx); return `0xh${sent.length}`; },
  waitForTransactionReceipt: async () => ({ status: 'success' }),
});

test('exposes four actions and supports EVM networks only', () => {
  const p = lightrailActionProvider({ fetch: mockLightRail().fetch });
  assert.deepEqual(p.getActions(wallet([])).map((a) => a.name), ['lightrail_get_quotes', 'lightrail_swap', 'lightrail_swap_link', 'lightrail_transfer_status']);
  assert.equal(p.supportsNetwork({ protocolFamily: 'evm' }), true);
  assert.equal(p.supportsNetwork({ protocolFamily: 'svm' }), false);
});

test('quotes return JSON; swap sends approval then swap through the wallet', async () => {
  const sent = [];
  const p = lightrailActionProvider({ fetch: mockLightRail().fetch, apiKey: 'k' });
  const acts = Object.fromEntries(p.getActions(wallet(sent)).map((a) => [a.name, a]));
  const q = JSON.parse(await acts.lightrail_get_quotes.invoke({ fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '100' }));
  assert.equal(q.quotes[0].expectedOut, '0.031 ETH');
  const s = JSON.parse(await acts.lightrail_swap.invoke({ fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '1' }));
  assert.equal(s.txHash, '0xh2');
  assert.equal(typeof sent[0].value, 'bigint');
});

test('errors come back as text, not throws', async () => {
  const p = lightrailActionProvider({ fetch: mockLightRail().fetch });
  const swap = p.getActions(wallet([])).find((a) => a.name === 'lightrail_swap');
  assert.match(await swap.invoke({ fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '1' }), /^Error: .*agent key/);
});

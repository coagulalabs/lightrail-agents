import test from 'node:test';
import assert from 'node:assert/strict';
import { lightrailTools, signerFromViem } from '../dist/index.js';
import { mockLightRail, mockSigner } from '../../../test/mock.mjs';

test('keyless gives quotes and links only', () => {
  assert.deepEqual(Object.keys(lightrailTools({ fetch: mockLightRail().fetch })).sort(), ['lightrail_get_quotes', 'lightrail_swap_link']);
  assert.deepEqual(Object.keys(lightrailTools({ fetch: mockLightRail().fetch, apiKey: 'k' })).sort(), ['lightrail_get_quotes', 'lightrail_swap_link', 'lightrail_transfer_status']);
});

test('key plus signer adds swap, which executes', async () => {
  const s = mockSigner();
  const tools = lightrailTools({ fetch: mockLightRail().fetch, apiKey: 'k', signer: s.signer });
  const out = await tools.lightrail_swap.execute({ fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '1' }, { toolCallId: 't', messages: [] });
  assert.equal(out.txHash, '0xhash2');
  const q = await tools.lightrail_get_quotes.execute({ fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '100' }, { toolCallId: 't', messages: [] });
  assert.equal(q.quotes.length, 2);
});

test('signerFromViem adapts a viem wallet', async () => {
  const calls = [];
  const signer = signerFromViem(
    { account: { address: '0xabc' }, chain: { id: 8453 }, sendTransaction: async (a) => { calls.push(a); return '0xv'; } },
    { waitForTransactionReceipt: async ({ hash }) => hash }
  );
  assert.equal(signer.chainId, 8453);
  assert.equal(await signer.sendTransaction({ to: '0x1', data: '0x', value: 0n, chainId: 8453 }), '0xv');
  assert.equal(calls[0].account.address, '0xabc');
  assert.equal(await signer.waitForReceipt('0xv'), '0xv');
  assert.throws(() => signerFromViem({ sendTransaction: async () => '' }), /account/);
});

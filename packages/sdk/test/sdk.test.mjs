import test from 'node:test';
import assert from 'node:assert/strict';
import { LightRailClient, getQuotesAction, swapAction, swapLinkAction, parseUnits, formatUnits, makeSchemas } from '../dist/index.js';
import { mockLightRail, mockSigner, USDC, ETH } from '../../../test/mock.mjs';
import { z } from 'zod';

test('parseUnits and formatUnits round-trip', () => {
  assert.equal(parseUnits('1.5', 6), '1500000');
  assert.equal(parseUnits('100', 6), '100000000');
  assert.equal(formatUnits('1500000', 6), '1.5');
  assert.equal(formatUnits('31000000000000000', 18), '0.031');
  assert.throws(() => parseUnits('1.1234567', 6), /decimal places/);
  assert.throws(() => parseUnits('0', 6), /greater than zero/);
  assert.throws(() => parseUnits('1e5', 6), /plain decimal/);
});

test('resolveToken matches symbols and refuses ambiguity', async () => {
  const m = mockLightRail();
  const c = new LightRailClient({ fetch: m.fetch });
  assert.equal((await c.resolveToken(8453, 'usdc')).address, USDC);
  assert.equal((await c.resolveToken(8453, USDC)).symbol, 'USDC');
  await assert.rejects(c.resolveToken(8453, 'DUP'), /More than one/);
  await assert.rejects(c.resolveToken(8453, 'NOPE'), /No token called/);
  await assert.rejects(c.resolveToken(8453, '0x9999999999999999999999999999999999999999'), /pass its decimals/);
  assert.equal(m.calls.filter((x) => x.name === 'lightrail_list_tokens').length, 1, 'token list is cached');
});

test('getQuotesAction sends base units and summarizes the best route', async () => {
  const m = mockLightRail();
  const out = await getQuotesAction(new LightRailClient({ fetch: m.fetch }), { fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '100' });
  const q = m.calls.find((x) => x.name === 'lightrail_get_quotes');
  assert.equal(q.args.fromAmount, '100000000');
  assert.equal(q.args.toChainId, 8453);
  assert.equal(q.args.toTokenAddress, ETH);
  assert.equal(q.auth, undefined, 'keyless');
  assert.equal(out.quotes[0].expectedOut, '0.031 ETH');
  assert.equal(out.quotes[0].best, true);
  assert.equal(out.sourcesQueried, 3);
});

test('swapAction needs a key', async () => {
  const m = mockLightRail();
  await assert.rejects(swapAction(new LightRailClient({ fetch: m.fetch }), mockSigner().signer, { fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '1' }), /agent key/);
});

test('swapAction approves, waits, then swaps', async () => {
  const m = mockLightRail();
  const s = mockSigner();
  const out = await swapAction(new LightRailClient({ fetch: m.fetch, apiKey: 'k' }), s.signer, { fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '1' });
  assert.deepEqual(s.sent.map((t) => t.data), ['0xapprove', '0xswap']);
  assert.deepEqual(s.waited, ['0xhash1']);
  assert.equal(out.txHash, '0xhash2');
  assert.equal(out.approvalTxHash, '0xhash1');
  assert.equal(m.calls.find((x) => x.name === 'lightrail_build_transaction').args.userAddress, s.signer.address);
  assert.equal(m.calls[0].auth, 'Bearer k');
});

test('swapAction sends nothing when the simulation reverts or the allowance is unknown', async () => {
  for (const build of [
    { approval: null, transaction: { to: '0xr', data: '0x', value: '0', chainId: 8453 }, simulation: { status: 'reverted', reason: 'slippage' } },
    { approval: { required: null, reason: 'rpc down' }, transaction: { to: '0xr', data: '0x', value: '0', chainId: 8453 } },
    { approval: null, transaction: { to: 'x', data: '0x', value: '0', chainId: 0, ecosystem: 'solana' } },
  ]) {
    const s = mockSigner();
    await assert.rejects(swapAction(new LightRailClient({ fetch: mockLightRail({ build }).fetch, apiKey: 'k' }), s.signer, { fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '1' }));
    assert.equal(s.sent.length, 0);
  }
});

test('swapAction refuses a wallet on the wrong chain', async () => {
  await assert.rejects(swapAction(new LightRailClient({ fetch: mockLightRail().fetch, apiKey: 'k' }), mockSigner(1).signer, { fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '1' }), /chain 1/);
});

test('swapLinkAction builds same-chain and cross-chain links', () => {
  assert.equal(swapLinkAction({ fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '5' }).url, 'https://www.lightrail.exchange/?from=USDC&to=ETH&amount=5&chain=8453');
  const cross = new URL(swapLinkAction({ fromChainId: 42161, toChainId: 8453, fromToken: 'USDC', toToken: 'USDC', referrer: '0x3D852318080C79741A829bc4eDeC1Fd7CbC93aC7' }).url);
  assert.equal(cross.searchParams.get('fromChain'), '42161');
  assert.equal(cross.searchParams.get('toChain'), '8453');
  assert.equal(cross.searchParams.get('ref'), '0x3D852318080C79741A829bc4eDeC1Fd7CbC93aC7');
  assert.throws(() => swapLinkAction({ fromChainId: 1, fromToken: 'a', toToken: 'b', referrer: 'bob' }), /referrer/);
});

test('tool errors surface as LightRailError', async () => {
  await assert.rejects(new LightRailClient({ fetch: mockLightRail().fetch }).callTool('lightrail_fail'), /boom/);
  await assert.rejects(new LightRailClient({ fetch: mockLightRail().fetch }).callTool('unknown'), /Unauthorized/);
});

test('schemas validate inputs', () => {
  const s = makeSchemas(z);
  assert.ok(s.quotesInput.safeParse({ fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '1.5', limit: 2 }).success);
  assert.ok(!s.swapInput.safeParse({ fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '1,5' }).success);
});

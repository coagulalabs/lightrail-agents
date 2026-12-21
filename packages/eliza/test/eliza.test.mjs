import test from 'node:test';
import assert from 'node:assert/strict';
import { lightrailPlugin, parseJsonObject } from '../dist/index.js';
import { mockLightRail } from '../../../test/mock.mjs';

const realFetch = globalThis.fetch;

function runtime(modelReply, settings = {}) {
  return { getSetting: (k) => settings[k] ?? null, useModel: async () => modelReply };
}
const msg = (text) => ({ content: { text } });
const action = (name) => lightrailPlugin.actions.find((a) => a.name === name);

test('parseJsonObject tolerates fences and chatter', () => {
  assert.deepEqual(parseJsonObject('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJsonObject('nothing here'), {});
});

test('validate only fires on trade talk', async () => {
  assert.equal(await action('LIGHTRAIL_GET_QUOTES').validate(runtime(''), msg('swap 100 USDC to ETH on Base')), true);
  assert.equal(await action('LIGHTRAIL_GET_QUOTES').validate(runtime(''), msg('good morning')), false);
  assert.equal(await action('LIGHTRAIL_SWAP_LINK').validate(runtime(''), msg('send me a link to swap ETH')), true);
});

test('quotes action extracts the trade and answers with the best route', async (t) => {
  const m = mockLightRail();
  globalThis.fetch = m.fetch;
  t.after(() => {
    globalThis.fetch = realFetch;
  });
  const replies = [];
  const res = await action('LIGHTRAIL_GET_QUOTES').handler(
    runtime('{"fromChainId":8453,"fromToken":"USDC","toToken":"ETH","amount":"100"}'),
    msg('what do I get for 100 USDC to ETH on Base'),
    undefined,
    undefined,
    async (c) => {
      replies.push(c);
      return [];
    }
  );
  assert.equal(res.success, true);
  assert.match(res.text, /0\.031 ETH via 1inch/);
  assert.equal(replies.length, 1);
  assert.equal(m.calls.find((c) => c.name === 'lightrail_get_quotes').args.fromAmount, '100000000');
});

test('quotes action asks for what is missing', async () => {
  const res = await action('LIGHTRAIL_GET_QUOTES').handler(runtime('{"fromToken":"USDC"}'), msg('quote USDC'), undefined, undefined, undefined);
  assert.equal(res.success, false);
  assert.match(res.text, /the chain.*the token to receive.*the amount/);
});

test('link action carries the referrer setting', async () => {
  const res = await action('LIGHTRAIL_SWAP_LINK').handler(
    runtime('{"fromChainId":42161,"toChainId":8453,"fromToken":"USDC","toToken":"USDC","amount":"50"}', {
      LIGHTRAIL_REFERRER: '0x3D852318080C79741A829bc4eDeC1Fd7CbC93aC7',
    }),
    msg('link to bridge 50 USDC Arbitrum to Base'),
    undefined,
    undefined,
    undefined
  );
  assert.equal(res.success, true);
  const url = new URL(res.data.url);
  assert.equal(url.searchParams.get('ref'), '0x3D852318080C79741A829bc4eDeC1Fd7CbC93aC7');
  assert.equal(url.searchParams.get('fromChain'), '42161');
});

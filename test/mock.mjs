// A fake LightRail MCP endpoint for unit tests. Records every call.
export const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
export const ETH = '0x0000000000000000000000000000000000000000';

export function mockLightRail({ build } = {}) {
  const calls = [];
  const fetch = async (url, init) => {
    const req = JSON.parse(init.body);
    const { name, arguments: args } = req.params || {};
    calls.push({ url, name, args, auth: init.headers.authorization, method: req.method });
    const ok = (structuredContent) => new Response(JSON.stringify({ jsonrpc: '2.0', id: req.id, result: { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent } }));
    if (name === 'lightrail_list_tokens') {
      return ok({ tokens: { [args.chainIds[0]]: [
        { address: USDC, symbol: 'USDC', decimals: 6, chainId: args.chainIds[0] },
        { address: ETH, symbol: 'ETH', decimals: 18, chainId: args.chainIds[0] },
        { address: '0x1111111111111111111111111111111111111111', symbol: 'DUP', decimals: 18, chainId: args.chainIds[0] },
        { address: '0x2222222222222222222222222222222222222222', symbol: 'DUP', decimals: 18, chainId: args.chainIds[0] },
      ] } });
    }
    if (name === 'lightrail_get_quotes') {
      return ok({
        quotes: [
          { source: 'oneinch', sourceLabel: '1inch', toAmount: '31000000000000000', toAmountMin: '30690000000000000', toAmountUSD: 99.5, gasCostUSD: 0.01, durationSec: 5, toToken: { decimals: 18 }, execution: { build: { id: 'q1' } } },
          { source: 'lifi', sourceLabel: 'LI.FI', toAmount: '30900000000000000', toAmountUSD: 99.2, execution: { build: { id: 'q2' } } },
        ],
        sourcesQueried: ['oneinch', 'lifi', 'relay'], sourcesFailed: [], sourcesEmpty: ['relay'], feeBps: 0,
      });
    }
    if (name === 'lightrail_build_transaction') {
      return ok(build || {
        source: 'oneinch',
        approval: { required: true, transaction: { to: USDC, data: '0xapprove', value: '0', chainId: 8453 } },
        transaction: { to: '0xrouter', data: '0xswap', value: '0', chainId: 8453, ecosystem: 'evm' },
        simulation: { status: 'needs-approval' },
      });
    }
    if (name === 'lightrail_get_transfer_status') return ok({ status: 'DONE', receivingTxHash: '0xdest' });
    if (name === 'lightrail_fail') return new Response(JSON.stringify({ jsonrpc: '2.0', id: req.id, result: { isError: true, content: [{ type: 'text', text: 'boom' }] } }));
    if (req.method === 'tools/list') return new Response(JSON.stringify({ jsonrpc: '2.0', id: req.id, result: { tools: [] } }));
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  };
  return { fetch, calls };
}

export function mockSigner(chainId = 8453) {
  const sent = [];
  const waited = [];
  return {
    sent, waited,
    signer: {
      address: '0x3D852318080C79741A829bc4eDeC1Fd7CbC93aC7',
      chainId,
      sendTransaction: async (tx) => { sent.push(tx); return `0xhash${sent.length}`; },
      waitForReceipt: async (h) => { waited.push(h); },
    },
  };
}

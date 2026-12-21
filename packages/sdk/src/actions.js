/**
 * The actions every plugin in this repo exposes, written once.
 *
 * Each framework package wraps these with its own schema type and calling
 * convention, so an agent gets the same names, descriptions, inputs and
 * answers whether it runs on AgentKit, GOAT, ElizaOS or the Vercel AI SDK.
 */
import { DEFAULT_BASE_URL, LightRailError, NATIVE_TOKEN } from './client.js';
// ---------------------------------------------------------------- amounts
/** "1.5" with 6 decimals -> "1500000". Refuses more fractional digits than the token has. */
export function parseUnits(amount, decimals) {
    const s = String(amount).trim();
    if (!/^\d+(\.\d+)?$/.test(s))
        throw new LightRailError(`Amount must be a plain decimal like 1.5, got "${amount}"`);
    const [whole, frac = ''] = s.split('.');
    if (frac.length > decimals)
        throw new LightRailError(`Amount ${s} has more than ${decimals} decimal places`);
    const out = (BigInt(whole) * 10n ** BigInt(decimals) + BigInt((frac + '0'.repeat(decimals)).slice(0, decimals) || '0')).toString();
    if (out === '0')
        throw new LightRailError('Amount must be greater than zero');
    return out;
}
/** "1500000" with 6 decimals -> "1.5". */
export function formatUnits(value, decimals) {
    const v = BigInt(value);
    const base = 10n ** BigInt(decimals);
    const whole = v / base;
    const frac = (v % base).toString().padStart(decimals, '0').replace(/0+$/, '');
    return frac ? `${whole}.${frac}` : whole.toString();
}
export const DESCRIPTIONS = {
    getQuotes: 'Get live quotes for a token swap or cross-chain bridge from LightRail, which asks every applicable DEX and bridge aggregator at once and ranks routes by what you actually receive. Works without an API key. Tokens can be symbols (USDC) or addresses; amount is a human decimal. Returns the best routes with expected output, minimum output, USD value and estimated time.',
    swap: "Swap or bridge tokens from the agent's own wallet at the best LightRail route. LightRail quotes every source, returns an unsigned, pre-simulated transaction, and the agent's wallet signs it; LightRail never holds funds. Sends the exact ERC-20 approval first when one is needed. Needs a LightRail agent key with the build scope. EVM chains only.",
    swapLink: 'Make a LightRail link that opens a swap or bridge already filled in, for a person to review and sign in their own wallet. Needs no key and moves nothing. Use it when the agent should not trade itself. Shared on X, Telegram or Discord it shows a preview card naming the trade.',
    transferStatus: 'Check whether a cross-chain transfer sent through LightRail has arrived. Pass the source transaction hash and both chain ids. Needs a LightRail agent key.',
};
export async function resolvePair(client, input) {
    const fromChainId = Number(input.fromChainId);
    const toChainId = Number(input.toChainId ?? input.fromChainId);
    const [from, to] = await Promise.all([
        client.resolveToken(fromChainId, input.fromToken, input.fromDecimals),
        client.resolveToken(toChainId, input.toToken, input.toDecimals),
    ]);
    return { fromChainId, toChainId, from, to, fromAmount: parseUnits(input.amount, from.decimals) };
}
function summarize(q, to, best) {
    const dec = q.toToken?.decimals ?? to.decimals;
    return {
        source: q.source,
        route: [q.sourceLabel || q.source, q.toolLabel].filter(Boolean).join(' via '),
        expectedOut: `${formatUnits(q.toAmount, dec)} ${to.symbol}`.trim(),
        minimumOut: q.toAmountMin ? `${formatUnits(q.toAmountMin, dec)} ${to.symbol}`.trim() : null,
        outputUsd: q.toAmountUSD ?? null,
        gasUsd: q.gasCostUSD ?? null,
        durationSec: q.durationSec ?? null,
        best,
        warnings: q.warnings || [],
    };
}
export async function getQuotesAction(client, input) {
    const pair = await resolvePair(client, input);
    const res = await client.getQuotes({
        fromChainId: pair.fromChainId,
        toChainId: pair.toChainId,
        fromTokenAddress: pair.from.address,
        toTokenAddress: pair.to.address,
        fromDecimals: pair.from.decimals,
        toDecimals: pair.to.decimals,
        fromSymbol: pair.from.symbol || undefined,
        toSymbol: pair.to.symbol || undefined,
        fromAmount: pair.fromAmount,
        ...(input.slippageBps ? { slippageBps: input.slippageBps } : {}),
    });
    const limit = Math.max(1, Math.min(10, input.limit ?? 3));
    return {
        pair: `${input.amount} ${pair.from.symbol || pair.from.address} on chain ${pair.fromChainId} -> ${pair.to.symbol || pair.to.address} on chain ${pair.toChainId}`,
        quotes: res.quotes.slice(0, limit).map((q, i) => summarize(q, pair.to, i === 0)),
        sourcesQueried: res.sourcesQueried.length,
        sourcesFailed: res.sourcesFailed,
        note: res.quotes.length ? undefined : 'No source has a route for this pair and amount right now.',
    };
}
export async function swapAction(client, signer, input) {
    if (!client.hasKey) {
        throw new LightRailError(`Swapping needs a LightRail agent key with the build scope. The wallet owner can mint one at ${client.baseUrl}/agent-keys, with spending caps.`);
    }
    if (signer.chainId != null && Number(signer.chainId) !== Number(input.fromChainId)) {
        throw new LightRailError(`The wallet is on chain ${signer.chainId}, but the swap starts on chain ${input.fromChainId}.`);
    }
    const pair = await resolvePair(client, input);
    const quotes = await client.getQuotes({
        fromChainId: pair.fromChainId,
        toChainId: pair.toChainId,
        fromTokenAddress: pair.from.address,
        toTokenAddress: pair.to.address,
        fromDecimals: pair.from.decimals,
        toDecimals: pair.to.decimals,
        fromSymbol: pair.from.symbol || undefined,
        toSymbol: pair.to.symbol || undefined,
        fromAmount: pair.fromAmount,
        fromAddress: signer.address,
        ...(input.slippageBps ? { slippageBps: input.slippageBps } : {}),
    });
    const best = quotes.quotes[0];
    if (!best)
        throw new LightRailError('No route for this pair and amount right now.');
    const built = await client.buildTransaction({
        source: best.source,
        build: best.execution.build,
        userAddress: signer.address,
        slippageBps: input.slippageBps ?? 100,
        ...(best.toAmountUSD != null ? { notionalUsd: best.toAmountUSD } : {}),
    });
    if (built.transaction?.ecosystem && built.transaction.ecosystem !== 'evm') {
        throw new LightRailError('This route needs a non-EVM signer; these plugins sign EVM transactions only.');
    }
    if (built.simulation?.status === 'reverted') {
        throw new LightRailError(`LightRail simulated this swap and it would revert: ${built.simulation.reason || 'no reason given'}. Nothing was sent.`);
    }
    if (built.approval?.required === null) {
        throw new LightRailError(`LightRail could not read the token allowance (${built.approval.reason || 'unknown'}). Check it before swapping; nothing was sent.`);
    }
    const sent = {};
    if (built.approval?.required && built.approval.transaction) {
        const a = built.approval.transaction;
        sent.approval = await signer.sendTransaction({ to: a.to, data: a.data, value: BigInt(a.value || '0'), chainId: Number(a.chainId) });
        if (signer.waitForReceipt)
            await signer.waitForReceipt(sent.approval);
    }
    const t = built.transaction;
    sent.swap = await signer.sendTransaction({ to: t.to, data: t.data, value: BigInt(t.value || '0'), chainId: Number(t.chainId) });
    const summary = summarize(best, pair.to, true);
    return {
        status: 'sent',
        route: summary.route,
        expectedOut: summary.expectedOut,
        minimumOut: summary.minimumOut,
        approvalTxHash: sent.approval,
        txHash: sent.swap,
        crossChain: pair.fromChainId !== pair.toChainId,
        next: pair.fromChainId !== pair.toChainId
            ? `Cross-chain: check arrival with lightrail_transfer_status (txHash ${sent.swap}, fromChainId ${pair.fromChainId}, toChainId ${pair.toChainId}).`
            : undefined,
    };
}
export function swapLinkAction(input) {
    const base = (input.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
    const q = new URLSearchParams();
    q.set('from', input.fromToken);
    q.set('to', input.toToken);
    if (input.amount)
        q.set('amount', String(input.amount));
    const toChain = input.toChainId ?? input.fromChainId;
    if (Number(toChain) === Number(input.fromChainId))
        q.set('chain', String(input.fromChainId));
    else {
        q.set('fromChain', String(input.fromChainId));
        q.set('toChain', String(toChain));
    }
    if (input.referrer) {
        if (!/^0x[0-9a-fA-F]{40}$/.test(input.referrer))
            throw new LightRailError('referrer must be a 0x wallet address');
        q.set('ref', input.referrer);
    }
    return {
        url: `${base}/?${q.toString()}`,
        note: 'Opens LightRail with the swap filled in and quotes fetched. Nothing moves until the person signs in their own wallet.',
    };
}
// ---------------------------------------------------------------- transfer status
export async function transferStatusAction(client, input) {
    return client.getTransferStatus({ txHash: input.txHash, fromChainId: Number(input.fromChainId), toChainId: Number(input.toChainId) });
}
export { NATIVE_TOKEN };
//# sourceMappingURL=actions.js.map
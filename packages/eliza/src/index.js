/**
 * LightRail plugin for ElizaOS.
 *
 * Two keyless actions: live swap/bridge quotes across every DEX and bridge
 * aggregator LightRail queries, and prefilled swap links a person signs in
 * their own wallet. The agent never touches funds.
 *
 * Settings (character secrets or env):
 *   LIGHTRAIL_API_KEY   optional, raises rate limits
 *   LIGHTRAIL_REFERRER  optional 0x wallet credited for trades made through links
 *   LIGHTRAIL_BASE_URL  optional, defaults to https://www.lightrail.exchange
 */
import { ModelType } from '@elizaos/core';
import { DESCRIPTIONS, LightRailClient, getQuotesAction, swapLinkAction } from '@lightrail-exchange/sdk';
const CHAIN_HINT = 'Chain ids: Ethereum 1, Base 8453, Arbitrum 42161, Optimism 10, Polygon 137, BNB Chain 56, Avalanche 43114.';
const TRADE_SCHEMA = {
    type: 'object',
    properties: {
        fromChainId: { type: 'number' },
        toChainId: { type: 'number' },
        fromToken: { type: 'string' },
        toToken: { type: 'string' },
        amount: { type: 'string' },
    },
};
function setting(runtime, key) {
    const v = runtime.getSetting(key);
    return v == null || v === '' ? undefined : String(v);
}
function clientFor(runtime) {
    return new LightRailClient({ apiKey: setting(runtime, 'LIGHTRAIL_API_KEY'), baseUrl: setting(runtime, 'LIGHTRAIL_BASE_URL') });
}
/** Ask the agent's small model to pull the trade out of the message. */
export async function extractTrade(runtime, message) {
    const text = message.content?.text || '';
    const prompt = `Extract the token swap or bridge the user is asking about from this message.
${CHAIN_HINT}
If only one chain is named, use it for both. Tokens are symbols (USDC, ETH) or 0x addresses. Amount is a plain decimal string of the token being sold, with no symbol.
Return JSON with fromChainId, toChainId, fromToken, toToken, amount. Leave out anything the message does not say.

Message: """${text}"""`;
    const out = (await runtime.useModel(ModelType.OBJECT_SMALL, { prompt, schema: TRADE_SCHEMA }));
    const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? undefined : Number(v));
    const str = (v) => (v == null || v === '' ? undefined : String(v).trim());
    const trade = {
        fromChainId: num(out?.fromChainId),
        toChainId: num(out?.toChainId),
        fromToken: str(out?.fromToken),
        toToken: str(out?.toToken),
        amount: str(out?.amount)?.replace(/,/g, ''),
    };
    if (trade.fromChainId && !trade.toChainId)
        trade.toChainId = trade.fromChainId;
    return trade;
}
function missing(trade, needAmount) {
    const m = [];
    if (!trade.fromChainId)
        m.push('the chain');
    if (!trade.fromToken)
        m.push('the token to sell');
    if (!trade.toToken)
        m.push('the token to receive');
    if (needAmount && !trade.amount)
        m.push('the amount');
    return m;
}
const TRADE_WORDS = /\b(swap|bridge|trade|convert|exchange|quote|price|rate|sell|buy|move)\b/i;
const quotesExamples = [
    [
        { name: '{{user1}}', content: { text: 'What would I get for 100 USDC to ETH on Base?' } },
        { name: '{{agentName}}', content: { text: 'Best route: about 0.031 ETH via 1inch.', actions: ['LIGHTRAIL_GET_QUOTES'] } },
    ],
    [
        { name: '{{user1}}', content: { text: 'quote bridging 50 USDC from Arbitrum to Base' } },
        { name: '{{agentName}}', content: { text: 'Checking every bridge for that now.', actions: ['LIGHTRAIL_GET_QUOTES'] } },
    ],
];
const linkExamples = [
    [
        { name: '{{user1}}', content: { text: 'Give me a link to swap 0.1 ETH to USDC on Base' } },
        { name: '{{agentName}}', content: { text: 'Here is a LightRail link with that swap filled in.', actions: ['LIGHTRAIL_SWAP_LINK'] } },
    ],
];
export const getQuotes = {
    name: 'LIGHTRAIL_GET_QUOTES',
    similes: ['SWAP_QUOTE', 'BRIDGE_QUOTE', 'GET_SWAP_PRICE', 'COMPARE_ROUTES', 'BEST_SWAP_ROUTE'],
    description: DESCRIPTIONS.getQuotes,
    validate: async (_runtime, message) => TRADE_WORDS.test(message.content?.text || ''),
    handler: async (runtime, message, _state, _options, callback) => {
        try {
            const trade = await extractTrade(runtime, message);
            const gaps = missing(trade, true);
            if (gaps.length) {
                const text = `To quote this I need ${gaps.join(', ')}.`;
                await callback?.({ text, actions: ['LIGHTRAIL_GET_QUOTES'] });
                return { success: false, text, error: text };
            }
            const result = await getQuotesAction(clientFor(runtime), trade);
            const best = result.quotes[0];
            const text = best
                ? `Best of ${result.sourcesQueried} sources for ${result.pair}: ${best.expectedOut} via ${best.route}` +
                    (best.minimumOut ? ` (at least ${best.minimumOut})` : '') +
                    (result.quotes.length > 1 ? `. Next: ${result.quotes.slice(1).map((q) => `${q.expectedOut} via ${q.route}`).join('; ')}` : '') +
                    '.'
                : result.note || 'No route right now.';
            await callback?.({ text, actions: ['LIGHTRAIL_GET_QUOTES'] });
            return { success: Boolean(best), text, data: result };
        }
        catch (err) {
            const text = `LightRail quote failed: ${err.message}`;
            await callback?.({ text, actions: ['LIGHTRAIL_GET_QUOTES'] });
            return { success: false, text, error: err };
        }
    },
    examples: quotesExamples,
};
export const swapLink = {
    name: 'LIGHTRAIL_SWAP_LINK',
    similes: ['SWAP_LINK', 'BRIDGE_LINK', 'SHARE_SWAP', 'PREFILLED_SWAP'],
    description: DESCRIPTIONS.swapLink,
    validate: async (_runtime, message) => TRADE_WORDS.test(message.content?.text || '') && /\blink|url\b/i.test(message.content?.text || ''),
    handler: async (runtime, message, _state, _options, callback) => {
        try {
            const trade = await extractTrade(runtime, message);
            const gaps = missing(trade, false);
            if (gaps.length) {
                const text = `To make the link I need ${gaps.join(', ')}.`;
                await callback?.({ text, actions: ['LIGHTRAIL_SWAP_LINK'] });
                return { success: false, text, error: text };
            }
            const { url, note } = swapLinkAction({
                fromChainId: trade.fromChainId,
                toChainId: trade.toChainId,
                fromToken: trade.fromToken,
                toToken: trade.toToken,
                amount: trade.amount,
                referrer: setting(runtime, 'LIGHTRAIL_REFERRER'),
                baseUrl: setting(runtime, 'LIGHTRAIL_BASE_URL'),
            });
            const text = `${url}\n${note}`;
            await callback?.({ text, actions: ['LIGHTRAIL_SWAP_LINK'] });
            return { success: true, text, data: { url } };
        }
        catch (err) {
            const text = `Could not make the LightRail link: ${err.message}`;
            await callback?.({ text, actions: ['LIGHTRAIL_SWAP_LINK'] });
            return { success: false, text, error: err };
        }
    },
    examples: linkExamples,
};
export const lightrailPlugin = {
    name: 'lightrail',
    description: 'Best-route swap and bridge quotes across every major DEX and bridge aggregator, and prefilled swap links, via LightRail. Non-custodial; no key needed.',
    actions: [getQuotes, swapLink],
};
export default lightrailPlugin;
//# sourceMappingURL=index.js.map
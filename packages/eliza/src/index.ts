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
import { ModelType, type Action, type ActionExample, type IAgentRuntime, type Memory, type Plugin } from '@elizaos/core';
import { DESCRIPTIONS, LightRailClient, getQuotesAction, swapLinkAction, type SwapInput } from '@lightrail-exchange/sdk';

export interface ExtractedTrade {
  fromChainId?: number;
  toChainId?: number;
  fromToken?: string;
  toToken?: string;
  amount?: string;
}

const CHAIN_HINT = 'Chain ids: Ethereum 1, Base 8453, Arbitrum 42161, Optimism 10, Polygon 137, BNB Chain 56, Avalanche 43114.';

/** Pull the first JSON object out of a model reply (tolerates code fences and chatter). */
export function parseJsonObject(text: string): Record<string, unknown> {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return {};
  try {
    const v = JSON.parse(text.slice(start, end + 1));
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function setting(runtime: IAgentRuntime, key: string): string | undefined {
  const v = runtime.getSetting(key);
  return v == null || v === '' ? undefined : String(v);
}

function clientFor(runtime: IAgentRuntime): LightRailClient {
  return new LightRailClient({ apiKey: setting(runtime, 'LIGHTRAIL_API_KEY'), baseUrl: setting(runtime, 'LIGHTRAIL_BASE_URL') });
}

/** Ask the agent's small model to pull the trade out of the message. */
export async function extractTrade(runtime: IAgentRuntime, message: Memory): Promise<ExtractedTrade> {
  const text = message.content?.text || '';
  const prompt = `Extract the token swap or bridge the user is asking about from this message.
${CHAIN_HINT}
If only one chain is named, use it for both. Tokens are symbols (USDC, ETH) or 0x addresses. Amount is a plain decimal string of the token being sold, with no symbol.
Reply with only a JSON object with keys fromChainId (number), toChainId (number), fromToken, toToken, amount (strings). Leave out anything the message does not say.

Message: """${text}"""`;
  // TEXT_SMALL exists in ElizaOS 1.x and 2.x; OBJECT_SMALL was dropped in 2.x.
  const reply = await runtime.useModel(ModelType.TEXT_SMALL, { prompt });
  const out = parseJsonObject(String(reply ?? ''));
  const num = (v: unknown) => (v == null || v === '' || Number.isNaN(Number(v)) ? undefined : Number(v));
  const str = (v: unknown) => (v == null || v === '' ? undefined : String(v).trim());
  const trade: ExtractedTrade = {
    fromChainId: num(out?.fromChainId),
    toChainId: num(out?.toChainId),
    fromToken: str(out?.fromToken),
    toToken: str(out?.toToken),
    amount: str(out?.amount)?.replace(/,/g, ''),
  };
  if (trade.fromChainId && !trade.toChainId) trade.toChainId = trade.fromChainId;
  return trade;
}

function missing(trade: ExtractedTrade, needAmount: boolean): string[] {
  const m: string[] = [];
  if (!trade.fromChainId) m.push('the chain');
  if (!trade.fromToken) m.push('the token to sell');
  if (!trade.toToken) m.push('the token to receive');
  if (needAmount && !trade.amount) m.push('the amount');
  return m;
}

const TRADE_WORDS = /\b(swap|bridge|trade|convert|exchange|quote|price|rate|sell|buy|move)\b/i;

const quotesExamples: ActionExample[][] = [
  [
    { name: '{{user1}}', content: { text: 'What would I get for 100 USDC to ETH on Base?' } },
    { name: '{{agentName}}', content: { text: 'Best route: about 0.031 ETH via 1inch.', actions: ['LIGHTRAIL_GET_QUOTES'] } },
  ],
  [
    { name: '{{user1}}', content: { text: 'quote bridging 50 USDC from Arbitrum to Base' } },
    { name: '{{agentName}}', content: { text: 'Checking every bridge for that now.', actions: ['LIGHTRAIL_GET_QUOTES'] } },
  ],
];

const linkExamples: ActionExample[][] = [
  [
    { name: '{{user1}}', content: { text: 'Give me a link to swap 0.1 ETH to USDC on Base' } },
    { name: '{{agentName}}', content: { text: 'Here is a LightRail link with that swap filled in.', actions: ['LIGHTRAIL_SWAP_LINK'] } },
  ],
];

export const getQuotes: Action = {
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
      const result = await getQuotesAction(clientFor(runtime), trade as SwapInput);
      const best = result.quotes[0];
      const text = best
        ? `Best of ${result.sourcesQueried} sources for ${result.pair}: ${best.expectedOut} via ${best.route}` +
          (best.minimumOut ? ` (at least ${best.minimumOut})` : '') +
          (result.quotes.length > 1 ? `. Next: ${result.quotes.slice(1).map((q) => `${q.expectedOut} via ${q.route}`).join('; ')}` : '') +
          '.'
        : result.note || 'No route right now.';
      await callback?.({ text, actions: ['LIGHTRAIL_GET_QUOTES'] });
      return { success: Boolean(best), text, data: JSON.parse(JSON.stringify(result)) };
    } catch (err) {
      const text = `LightRail quote failed: ${(err as Error).message}`;
      await callback?.({ text, actions: ['LIGHTRAIL_GET_QUOTES'] });
      return { success: false, text, error: err as Error };
    }
  },
  examples: quotesExamples,
};

export const swapLink: Action = {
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
        fromChainId: trade.fromChainId!,
        toChainId: trade.toChainId,
        fromToken: trade.fromToken!,
        toToken: trade.toToken!,
        amount: trade.amount,
        referrer: setting(runtime, 'LIGHTRAIL_REFERRER'),
        baseUrl: setting(runtime, 'LIGHTRAIL_BASE_URL'),
      });
      const text = `${url}\n${note}`;
      await callback?.({ text, actions: ['LIGHTRAIL_SWAP_LINK'] });
      return { success: true, text, data: { url } };
    } catch (err) {
      const text = `Could not make the LightRail link: ${(err as Error).message}`;
      await callback?.({ text, actions: ['LIGHTRAIL_SWAP_LINK'] });
      return { success: false, text, error: err as Error };
    }
  },
  examples: linkExamples,
};

export const lightrailPlugin: Plugin = {
  name: 'lightrail',
  description: 'Best-route swap and bridge quotes across every major DEX and bridge aggregator, and prefilled swap links, via LightRail. Non-custodial; no key needed.',
  actions: [getQuotes, swapLink],
};

export default lightrailPlugin;

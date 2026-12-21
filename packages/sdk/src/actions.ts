/**
 * The actions every plugin in this repo exposes, written once.
 *
 * Each framework package wraps these with its own schema type and calling
 * convention, so an agent gets the same names, descriptions, inputs and
 * answers whether it runs on AgentKit, GOAT, ElizaOS or the Vercel AI SDK.
 */
import { DEFAULT_BASE_URL, LightRailClient, LightRailError, NATIVE_TOKEN, type Quote, type TokenInfo } from './client.js';

// ---------------------------------------------------------------- amounts

/** "1.5" with 6 decimals -> "1500000". Refuses more fractional digits than the token has. */
export function parseUnits(amount: string, decimals: number): string {
  const s = String(amount).trim();
  if (!/^\d+(\.\d+)?$/.test(s)) throw new LightRailError(`Amount must be a plain decimal like 1.5, got "${amount}"`);
  const [whole, frac = ''] = s.split('.');
  if (frac.length > decimals) throw new LightRailError(`Amount ${s} has more than ${decimals} decimal places`);
  const out = (BigInt(whole) * 10n ** BigInt(decimals) + BigInt((frac + '0'.repeat(decimals)).slice(0, decimals) || '0')).toString();
  if (out === '0') throw new LightRailError('Amount must be greater than zero');
  return out;
}

/** "1500000" with 6 decimals -> "1.5". */
export function formatUnits(value: string, decimals: number): string {
  const v = BigInt(value);
  const base = 10n ** BigInt(decimals);
  const whole = v / base;
  const frac = (v % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : whole.toString();
}

// ---------------------------------------------------------------- shared inputs

export interface SwapInput {
  /** Chain the tokens leave from, e.g. 8453 for Base. */
  fromChainId: number;
  /** Destination chain. Omit (or same as fromChainId) for a same-chain swap. */
  toChainId?: number;
  /** Symbol (USDC) or address. Use 0x000…000 for the chain's native coin. */
  fromToken: string;
  toToken: string;
  /** Human amount of fromToken, e.g. "25" or "0.1". */
  amount: string;
  /** Needed only for a token address LightRail doesn't list. */
  fromDecimals?: number;
  toDecimals?: number;
  /** Max slippage in basis points. Default 100 (1%). */
  slippageBps?: number;
}

export const DESCRIPTIONS = {
  getQuotes:
    'Get live quotes for a token swap or cross-chain bridge from LightRail, which asks every applicable DEX and bridge aggregator at once and ranks routes by what you actually receive. Works without an API key. Tokens can be symbols (USDC) or addresses; amount is a human decimal. Returns the best routes with expected output, minimum output, USD value and estimated time.',
  swap:
    "Swap or bridge tokens from the agent's own wallet at the best LightRail route. LightRail quotes every source, returns an unsigned, pre-simulated transaction, and the agent's wallet signs it; LightRail never holds funds. Sends the exact ERC-20 approval first when one is needed. Needs a LightRail agent key with the build scope. EVM chains only.",
  swapLink:
    'Make a LightRail link that opens a swap or bridge already filled in, for a person to review and sign in their own wallet. Needs no key and moves nothing. Use it when the agent should not trade itself. Shared on X, Telegram or Discord it shows a preview card naming the trade.',
  transferStatus:
    'Check whether a cross-chain transfer sent through LightRail has arrived. Pass the source transaction hash and both chain ids. Needs a LightRail agent key.',
} as const;

// ---------------------------------------------------------------- quotes

export interface ResolvedPair {
  fromChainId: number;
  toChainId: number;
  from: TokenInfo;
  to: TokenInfo;
  fromAmount: string;
}

export async function resolvePair(client: LightRailClient, input: SwapInput): Promise<ResolvedPair> {
  const fromChainId = Number(input.fromChainId);
  const toChainId = Number(input.toChainId ?? input.fromChainId);
  const [from, to] = await Promise.all([
    client.resolveToken(fromChainId, input.fromToken, input.fromDecimals),
    client.resolveToken(toChainId, input.toToken, input.toDecimals),
  ]);
  return { fromChainId, toChainId, from, to, fromAmount: parseUnits(input.amount, from.decimals) };
}

export interface QuoteSummary {
  source: string;
  route: string;
  expectedOut: string;
  minimumOut: string | null;
  outputUsd: number | null;
  gasUsd: number | null;
  durationSec: number | null;
  best: boolean;
  warnings: string[];
}

function summarize(q: Quote, to: TokenInfo, best: boolean): QuoteSummary {
  const dec = q.toToken?.decimals ?? to.decimals;
  return {
    source: q.source,
    route: [...new Set([q.sourceLabel || q.source, (q as any).toolLabel].filter(Boolean))].join(' via '),
    expectedOut: `${formatUnits(q.toAmount, dec)} ${to.symbol}`.trim(),
    minimumOut: q.toAmountMin ? `${formatUnits(q.toAmountMin, dec)} ${to.symbol}`.trim() : null,
    outputUsd: q.toAmountUSD ?? null,
    gasUsd: q.gasCostUSD ?? null,
    durationSec: q.durationSec ?? null,
    best,
    warnings: q.warnings || [],
  };
}

export async function getQuotesAction(client: LightRailClient, input: SwapInput & { limit?: number }) {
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

// ---------------------------------------------------------------- swap

/** The minimum a wallet must do for LightRail: say who it is and send a transaction. */
export interface EvmSigner {
  address: string;
  /** Chain the wallet is on, if it is fixed to one. */
  chainId?: number;
  sendTransaction(tx: { to: string; data: string; value: bigint; chainId: number }): Promise<string>;
  /** Optional: wait until mined. Approvals are awaited before the swap when present. */
  waitForReceipt?(hash: string): Promise<unknown>;
}

export async function swapAction(client: LightRailClient, signer: EvmSigner, input: SwapInput) {
  if (!client.hasKey) {
    throw new LightRailError(
      `Swapping needs a LightRail agent key with the build scope. The wallet owner can mint one at ${client.baseUrl}/agent-keys, with spending caps.`
    );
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
  if (!best) throw new LightRailError('No route for this pair and amount right now.');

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
    throw new LightRailError(
      `LightRail could not read the token allowance (${built.approval.reason || 'unknown'}). Check it before swapping; nothing was sent.`
    );
  }

  const sent: { approval?: string; swap?: string } = {};
  if (built.approval?.required && built.approval.transaction) {
    const a = built.approval.transaction;
    sent.approval = await signer.sendTransaction({ to: a.to, data: a.data, value: BigInt(a.value || '0'), chainId: Number(a.chainId) });
    if (signer.waitForReceipt) await signer.waitForReceipt(sent.approval);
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
    next:
      pair.fromChainId !== pair.toChainId
        ? `Cross-chain: check arrival with lightrail_transfer_status (txHash ${sent.swap}, fromChainId ${pair.fromChainId}, toChainId ${pair.toChainId}).`
        : undefined,
  };
}

// ---------------------------------------------------------------- swap link

export interface SwapLinkInput {
  fromChainId: number;
  toChainId?: number;
  /** Symbol or address. */
  fromToken: string;
  toToken: string;
  /** Human amount, optional. */
  amount?: string;
  /** Your own 0x wallet: trades made through the link within 30 days are credited to it. */
  referrer?: string;
  baseUrl?: string;
}

export function swapLinkAction(input: SwapLinkInput) {
  const base = (input.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const q = new URLSearchParams();
  q.set('from', input.fromToken);
  q.set('to', input.toToken);
  if (input.amount) q.set('amount', String(input.amount));
  const toChain = input.toChainId ?? input.fromChainId;
  if (Number(toChain) === Number(input.fromChainId)) q.set('chain', String(input.fromChainId));
  else {
    q.set('fromChain', String(input.fromChainId));
    q.set('toChain', String(toChain));
  }
  if (input.referrer) {
    if (!/^0x[0-9a-fA-F]{40}$/.test(input.referrer)) throw new LightRailError('referrer must be a 0x wallet address');
    q.set('ref', input.referrer);
  }
  return {
    url: `${base}/?${q.toString()}`,
    note: 'Opens LightRail with the swap filled in and quotes fetched. Nothing moves until the person signs in their own wallet.',
  };
}

// ---------------------------------------------------------------- transfer status

export async function transferStatusAction(client: LightRailClient, input: { txHash: string; fromChainId: number; toChainId: number }) {
  return client.getTransferStatus({ txHash: input.txHash, fromChainId: Number(input.fromChainId), toChainId: Number(input.toChainId) });
}

export { NATIVE_TOKEN };

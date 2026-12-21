/**
 * The actions every plugin in this repo exposes, written once.
 *
 * Each framework package wraps these with its own schema type and calling
 * convention, so an agent gets the same names, descriptions, inputs and
 * answers whether it runs on AgentKit, GOAT, ElizaOS or the Vercel AI SDK.
 */
import { LightRailClient, NATIVE_TOKEN, type TokenInfo } from './client.js';
/** "1.5" with 6 decimals -> "1500000". Refuses more fractional digits than the token has. */
export declare function parseUnits(amount: string, decimals: number): string;
/** "1500000" with 6 decimals -> "1.5". */
export declare function formatUnits(value: string, decimals: number): string;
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
export declare const DESCRIPTIONS: {
    readonly getQuotes: "Get live quotes for a token swap or cross-chain bridge from LightRail, which asks every applicable DEX and bridge aggregator at once and ranks routes by what you actually receive. Works without an API key. Tokens can be symbols (USDC) or addresses; amount is a human decimal. Returns the best routes with expected output, minimum output, USD value and estimated time.";
    readonly swap: "Swap or bridge tokens from the agent's own wallet at the best LightRail route. LightRail quotes every source, returns an unsigned, pre-simulated transaction, and the agent's wallet signs it; LightRail never holds funds. Sends the exact ERC-20 approval first when one is needed. Needs a LightRail agent key with the build scope. EVM chains only.";
    readonly swapLink: "Make a LightRail link that opens a swap or bridge already filled in, for a person to review and sign in their own wallet. Needs no key and moves nothing. Use it when the agent should not trade itself. Shared on X, Telegram or Discord it shows a preview card naming the trade.";
    readonly transferStatus: "Check whether a cross-chain transfer sent through LightRail has arrived. Pass the source transaction hash and both chain ids. Needs a LightRail agent key.";
};
export interface ResolvedPair {
    fromChainId: number;
    toChainId: number;
    from: TokenInfo;
    to: TokenInfo;
    fromAmount: string;
}
export declare function resolvePair(client: LightRailClient, input: SwapInput): Promise<ResolvedPair>;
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
export declare function getQuotesAction(client: LightRailClient, input: SwapInput & {
    limit?: number;
}): Promise<{
    pair: string;
    quotes: QuoteSummary[];
    sourcesQueried: number;
    sourcesFailed: string[];
    note: string | undefined;
}>;
/** The minimum a wallet must do for LightRail: say who it is and send a transaction. */
export interface EvmSigner {
    address: string;
    /** Chain the wallet is on, if it is fixed to one. */
    chainId?: number;
    sendTransaction(tx: {
        to: string;
        data: string;
        value: bigint;
        chainId: number;
    }): Promise<string>;
    /** Optional: wait until mined. Approvals are awaited before the swap when present. */
    waitForReceipt?(hash: string): Promise<unknown>;
}
export declare function swapAction(client: LightRailClient, signer: EvmSigner, input: SwapInput): Promise<{
    status: string;
    route: string;
    expectedOut: string;
    minimumOut: string | null;
    approvalTxHash: string | undefined;
    txHash: string;
    crossChain: boolean;
    next: string | undefined;
}>;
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
export declare function swapLinkAction(input: SwapLinkInput): {
    url: string;
    note: string;
};
export declare function transferStatusAction(client: LightRailClient, input: {
    txHash: string;
    fromChainId: number;
    toChainId: number;
}): Promise<Record<string, unknown>>;
export { NATIVE_TOKEN };

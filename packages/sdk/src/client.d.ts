/**
 * A small client for LightRail's agent interface.
 *
 * It talks to the hosted MCP endpoint (JSON-RPC `tools/call`), the same
 * surface LLM agents use, so every plugin in this repo gets the same tools,
 * caps and error messages. Chains, tokens and quotes work without a key (a
 * low per-IP rate). Building transactions and transfer status need an agent
 * key from https://www.lightrail.exchange/agent-keys.
 *
 * LightRail never signs or holds funds: build returns an UNSIGNED
 * transaction for the caller's own wallet.
 */
export declare const DEFAULT_BASE_URL = "https://www.lightrail.exchange";
export declare const NATIVE_TOKEN = "0x0000000000000000000000000000000000000000";
export interface LightRailOptions {
    /** Agent key (lr_agent_…). Optional for chains, tokens and quotes. */
    apiKey?: string;
    /** Defaults to https://www.lightrail.exchange */
    baseUrl?: string;
    /** Defaults to the global fetch. */
    fetch?: typeof fetch;
    /** Per-request timeout in ms. Default 30000. */
    timeoutMs?: number;
}
export interface Chain {
    id: number;
    key: string;
    name: string;
}
export interface TokenInfo {
    address: string;
    symbol: string;
    name?: string;
    decimals: number;
    chainId: number;
    priceUSD?: string;
}
export interface QuoteRequest {
    fromChainId: number;
    toChainId: number;
    fromTokenAddress: string;
    toTokenAddress: string;
    fromDecimals: number;
    toDecimals: number;
    /** Smallest-unit integer string, never a decimal. */
    fromAmount: string;
    fromSymbol?: string;
    toSymbol?: string;
    fromAddress?: string;
    slippageBps?: number;
}
export interface Quote {
    source: string;
    sourceLabel?: string;
    fromChainId: number;
    toChainId: number;
    crossChain: boolean;
    fromToken: {
        address: string;
        symbol: string | null;
        decimals: number;
    };
    toToken: {
        address: string;
        symbol: string | null;
        decimals: number;
    };
    fromAmount: string;
    toAmount: string;
    toAmountMin: string | null;
    toAmountUSD: number | null;
    gasCostUSD: number | null;
    durationSec: number | null;
    tags?: string[];
    warnings?: string[];
    execution: {
        kind: string;
        source: string;
        build: Record<string, unknown>;
    };
    [key: string]: unknown;
}
export interface QuoteResponse {
    quotes: Quote[];
    sourcesQueried: string[];
    sourcesFailed: string[];
    sourcesEmpty: string[];
    feeBps: number;
}
export interface EvmTransaction {
    to: string;
    data: string;
    /** Decimal string of native value. */
    value: string;
    chainId: number;
    ecosystem?: string;
    [key: string]: unknown;
}
export interface BuildRequest {
    source: string;
    build: Record<string, unknown>;
    userAddress: string;
    receiver?: string;
    slippageBps?: number;
    notionalUsd?: number;
    clientOrderId?: string;
}
export interface BuildResponse {
    source: string;
    approval: {
        required: boolean | null;
        token?: string;
        spender?: string;
        amount?: string;
        reason?: string;
        transaction?: EvmTransaction;
    } | null;
    transaction: EvmTransaction;
    simulation?: {
        status: 'ok' | 'reverted' | 'needs-approval' | 'unavailable';
        reason?: string;
        gasEstimate?: string;
    };
    [key: string]: unknown;
}
export interface TransferStatusRequest {
    txHash: string;
    fromChainId: number;
    toChainId: number;
}
export declare class LightRailError extends Error {
    readonly status?: number | undefined;
    constructor(message: string, status?: number | undefined);
}
export declare class LightRailClient {
    readonly baseUrl: string;
    private readonly apiKey?;
    private readonly fetchImpl;
    private readonly timeoutMs;
    private tokenCache;
    constructor(options?: LightRailOptions);
    get hasKey(): boolean;
    /** Call any LightRail MCP tool by name and return its structured result. */
    callTool<T = unknown>(name: string, args?: Record<string, unknown>): Promise<T>;
    listChains(): Promise<Chain[]>;
    /** Ranked token lists, cached per chain for the life of the client. */
    listTokens(chainId: number): Promise<TokenInfo[]>;
    /**
     * Find a token by symbol or address on one chain. An address that is not in
     * LightRail's list needs `decimals` from the caller. Symbols are matched
     * exactly (case-insensitive); an ambiguous symbol is refused rather than
     * guessed, because a wrong address routes funds to the wrong contract.
     */
    resolveToken(chainId: number, token: string, decimals?: number): Promise<TokenInfo>;
    getQuotes(request: QuoteRequest): Promise<QuoteResponse>;
    /** Needs an agent key with the `build` scope. */
    buildTransaction(request: BuildRequest): Promise<BuildResponse>;
    /** Needs an agent key. */
    getTransferStatus(request: TransferStatusRequest): Promise<Record<string, unknown>>;
    private requireKey;
}

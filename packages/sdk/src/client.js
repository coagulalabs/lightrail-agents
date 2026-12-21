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
export const DEFAULT_BASE_URL = 'https://www.lightrail.exchange';
export const NATIVE_TOKEN = '0x0000000000000000000000000000000000000000';
export class LightRailError extends Error {
    status;
    constructor(message, status) {
        super(message);
        this.status = status;
        this.name = 'LightRailError';
    }
}
let rpcId = 0;
export class LightRailClient {
    baseUrl;
    apiKey;
    fetchImpl;
    timeoutMs;
    tokenCache = new Map();
    constructor(options = {}) {
        this.baseUrl = (options.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
        this.apiKey = options.apiKey || undefined;
        this.fetchImpl = options.fetch || globalThis.fetch;
        this.timeoutMs = options.timeoutMs ?? 30_000;
        if (!this.fetchImpl)
            throw new LightRailError('No fetch available; pass options.fetch');
    }
    get hasKey() {
        return Boolean(this.apiKey);
    }
    /** Call any LightRail MCP tool by name and return its structured result. */
    async callTool(name, args = {}) {
        const headers = {
            'content-type': 'application/json',
            accept: 'application/json',
            'mcp-protocol-version': '2025-06-18',
        };
        if (this.apiKey)
            headers.authorization = `Bearer ${this.apiKey}`;
        const res = await this.fetchImpl(`${this.baseUrl}/api/agent/mcp`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: args } }),
            signal: AbortSignal.timeout(this.timeoutMs),
        });
        let body;
        try {
            body = await res.json();
        }
        catch {
            throw new LightRailError(`LightRail answered ${res.status} with no JSON`, res.status);
        }
        if (body?.error) {
            const msg = typeof body.error === 'string' ? body.error : body.error.message;
            throw new LightRailError(msg || `LightRail answered ${res.status}`, res.status);
        }
        const result = body?.result;
        if (!result)
            throw new LightRailError(`LightRail answered ${res.status} with no result`, res.status);
        if (result.isError) {
            const text = (result.content || []).map((c) => c?.text).filter(Boolean).join('\n');
            throw new LightRailError(text || `${name} failed`, res.status);
        }
        if (result.structuredContent !== undefined)
            return result.structuredContent;
        const text = result.content?.[0]?.text;
        try {
            return JSON.parse(text);
        }
        catch {
            return text;
        }
    }
    async listChains() {
        const out = await this.callTool('lightrail_list_chains');
        return out.chains;
    }
    /** Ranked token lists, cached per chain for the life of the client. */
    async listTokens(chainId) {
        let cached = this.tokenCache.get(chainId);
        if (!cached) {
            cached = this.callTool('lightrail_list_tokens', { chainIds: [chainId] }).then((out) => out.tokens?.[String(chainId)] || []);
            cached.catch(() => this.tokenCache.delete(chainId));
            this.tokenCache.set(chainId, cached);
        }
        return cached;
    }
    /**
     * Find a token by symbol or address on one chain. An address that is not in
     * LightRail's list needs `decimals` from the caller. Symbols are matched
     * exactly (case-insensitive); an ambiguous symbol is refused rather than
     * guessed, because a wrong address routes funds to the wrong contract.
     */
    async resolveToken(chainId, token, decimals) {
        const wanted = token.trim();
        const isAddress = /^0x[0-9a-fA-F]{40}$/.test(wanted) || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(wanted);
        if (isAddress && wanted.toLowerCase() === NATIVE_TOKEN && decimals != null) {
            return { address: NATIVE_TOKEN, symbol: 'NATIVE', decimals, chainId };
        }
        const list = await this.listTokens(chainId);
        if (isAddress) {
            const hit = list.find((t) => t.address.toLowerCase() === wanted.toLowerCase());
            if (hit)
                return hit;
            if (decimals == null) {
                throw new LightRailError(`Token ${wanted} is not in LightRail's list for chain ${chainId}; pass its decimals`);
            }
            return { address: wanted, symbol: '', decimals, chainId };
        }
        const hits = list.filter((t) => t.symbol.toLowerCase() === wanted.toLowerCase());
        if (hits.length === 1)
            return hits[0];
        if (hits.length > 1) {
            throw new LightRailError(`More than one token on chain ${chainId} is called ${wanted}: ${hits.map((t) => t.address).join(', ')}. Pass the address.`);
        }
        throw new LightRailError(`No token called ${wanted} on chain ${chainId}. Pass its address and decimals.`);
    }
    async getQuotes(request) {
        return this.callTool('lightrail_get_quotes', request);
    }
    /** Needs an agent key with the `build` scope. */
    async buildTransaction(request) {
        this.requireKey('buildTransaction');
        return this.callTool('lightrail_build_transaction', request);
    }
    /** Needs an agent key. */
    async getTransferStatus(request) {
        this.requireKey('getTransferStatus');
        return this.callTool('lightrail_get_transfer_status', request);
    }
    requireKey(what) {
        if (!this.apiKey) {
            throw new LightRailError(`${what} needs a LightRail agent key. Mint one with a wallet signature at ${this.baseUrl}/agent-keys.`);
        }
    }
}
//# sourceMappingURL=client.js.map
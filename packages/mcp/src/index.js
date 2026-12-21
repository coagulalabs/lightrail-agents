#!/usr/bin/env node
/**
 * lightrail-mcp: LightRail's hosted MCP server, over stdio.
 *
 * For MCP clients that launch a local command instead of connecting to a URL.
 * Every JSON-RPC message read from stdin (one per line) is POSTed to
 * https://www.lightrail.exchange/api/agent/mcp, and the answer is written to
 * stdout. The hosted server is stateless, so nothing is kept between calls.
 *
 * Environment:
 *   LIGHTRAIL_API_KEY   optional agent key (lr_agent_…). Without one, chains,
 *                       tokens and quotes still work at a low rate.
 *   LIGHTRAIL_MCP_URL   optional, defaults to the hosted endpoint.
 *
 * Logs go to stderr only: stdout carries the protocol.
 */
import { createInterface } from 'node:readline';
export const DEFAULT_URL = 'https://www.lightrail.exchange/api/agent/mcp';
/** Forward one JSON-RPC message. Returns the response text, or null for a notification. */
export async function forward(line, options = {}) {
    const fetchImpl = options.fetch || globalThis.fetch;
    let msg;
    try {
        msg = JSON.parse(line);
    }
    catch {
        return JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    }
    const isNotification = msg && (msg.id === undefined || msg.id === null);
    const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
    if (options.apiKey)
        headers.authorization = `Bearer ${options.apiKey}`;
    let res;
    try {
        res = await fetchImpl(options.url || DEFAULT_URL, { method: 'POST', headers, body: line, signal: AbortSignal.timeout(60_000) });
    }
    catch (err) {
        if (isNotification)
            return null;
        return JSON.stringify({ jsonrpc: '2.0', id: msg?.id ?? null, error: { code: -32603, message: `LightRail is unreachable: ${err?.message || err}` } });
    }
    if (res.status === 202 || isNotification)
        return null;
    const text = await res.text();
    try {
        const body = JSON.parse(text);
        // HTTP-level refusals (401, 429) can arrive as a bare { error } rather than JSON-RPC.
        if (body && body.jsonrpc === '2.0')
            return JSON.stringify(body);
        const message = typeof body?.error === 'string' ? body.error : body?.error?.message || `HTTP ${res.status}`;
        return JSON.stringify({ jsonrpc: '2.0', id: msg?.id ?? null, error: { code: -32603, message } });
    }
    catch {
        return JSON.stringify({ jsonrpc: '2.0', id: msg?.id ?? null, error: { code: -32603, message: `LightRail answered ${res.status}` } });
    }
}
export function run(options = {}) {
    const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
    let queue = Promise.resolve();
    rl.on('line', (line) => {
        if (!line.trim())
            return;
        // Keep answers in request order.
        queue = queue.then(async () => {
            const out = await forward(line, options);
            if (out)
                process.stdout.write(out + '\n');
        });
    });
    rl.on('close', () => {
        queue.finally(() => process.exit(0));
    });
}
const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain || process.argv[1]?.endsWith('lightrail-mcp')) {
    run({ url: process.env.LIGHTRAIL_MCP_URL || DEFAULT_URL, apiKey: process.env.LIGHTRAIL_API_KEY || undefined });
    process.stderr.write(`lightrail-mcp: forwarding stdio to ${process.env.LIGHTRAIL_MCP_URL || DEFAULT_URL}\n`);
}
//# sourceMappingURL=index.js.map
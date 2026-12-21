#!/usr/bin/env node
export declare const DEFAULT_URL = "https://www.lightrail.exchange/api/agent/mcp";
export interface BridgeOptions {
    url?: string;
    apiKey?: string;
    fetch?: typeof fetch;
}
/** Forward one JSON-RPC message. Returns the response text, or null for a notification. */
export declare function forward(line: string, options?: BridgeOptions): Promise<string | null>;
export declare function run(options?: BridgeOptions): void;

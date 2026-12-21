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
import { type Action, type IAgentRuntime, type Memory, type Plugin } from '@elizaos/core';
export interface ExtractedTrade {
    fromChainId?: number;
    toChainId?: number;
    fromToken?: string;
    toToken?: string;
    amount?: string;
}
/** Ask the agent's small model to pull the trade out of the message. */
export declare function extractTrade(runtime: IAgentRuntime, message: Memory): Promise<ExtractedTrade>;
export declare const getQuotes: Action;
export declare const swapLink: Action;
export declare const lightrailPlugin: Plugin;
export default lightrailPlugin;

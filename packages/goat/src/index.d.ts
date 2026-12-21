/**
 * LightRail plugin for the GOAT SDK.
 *
 *   import { getOnChainTools } from '@goat-sdk/adapter-vercel-ai';
 *   import { lightrail } from '@lightrail-exchange/goat';
 *
 *   const tools = await getOnChainTools({
 *     wallet: viem(walletClient),
 *     plugins: [lightrail({ apiKey: process.env.LIGHTRAIL_API_KEY })],
 *   });
 *
 * Quotes and swap links work without a key. Swaps need an agent key with the
 * `build` scope, minted by the wallet owner at
 * https://www.lightrail.exchange/agent-keys with its own spending caps.
 */
import { PluginBase, type Chain } from '@goat-sdk/core';
import type { EVMWalletClient } from '@goat-sdk/wallet-evm';
import { LightRailClient, type EvmSigner, type LightRailOptions } from '@lightrail-exchange/sdk';
/** GOAT's EVM wallet as the minimal signer LightRail needs. */
export declare function signerFromWallet(wallet: EVMWalletClient): EvmSigner;
export declare class LightRailPlugin extends PluginBase<EVMWalletClient> {
    readonly client: LightRailClient;
    constructor(options?: LightRailOptions);
    supportsChain(chain: Chain): boolean;
    getTools(wallet: EVMWalletClient): {
        execute(parameters: any): any;
        readonly name: string;
        readonly description: string;
        readonly parameters: any;
    }[];
}
export declare const lightrail: (options?: LightRailOptions) => LightRailPlugin;

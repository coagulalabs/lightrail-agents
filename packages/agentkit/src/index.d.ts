/**
 * LightRail action provider for Coinbase AgentKit.
 *
 *   import { AgentKit } from '@coinbase/agentkit';
 *   import { lightrailActionProvider } from '@lightrail-exchange/agentkit';
 *
 *   const agentkit = await AgentKit.from({
 *     walletProvider,
 *     actionProviders: [lightrailActionProvider({ apiKey: process.env.LIGHTRAIL_API_KEY })],
 *   });
 *
 * Quotes and swap links work without a key. Swaps need an agent key with the
 * `build` scope, minted by the wallet owner at
 * https://www.lightrail.exchange/agent-keys with its own spending caps.
 */
import { ActionProvider, EvmWalletProvider, type Action, type Network } from '@coinbase/agentkit';
import { LightRailClient, type EvmSigner, type LightRailOptions } from '@lightrail-exchange/sdk';
/** AgentKit's EVM wallet as the minimal signer LightRail needs. */
export declare function signerFromWallet(wallet: EvmWalletProvider): EvmSigner;
export declare class LightRailActionProvider extends ActionProvider<EvmWalletProvider> {
    readonly client: LightRailClient;
    constructor(options?: LightRailOptions);
    getActions(wallet: EvmWalletProvider): Action[];
    /** EVM networks. LightRail checks the chain itself when quoting. */
    supportsNetwork(network: Network): boolean;
}
export declare const lightrailActionProvider: (options?: LightRailOptions) => LightRailActionProvider;

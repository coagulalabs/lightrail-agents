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
import { PluginBase, createTool } from '@goat-sdk/core';
import { z } from 'zod';
import { DESCRIPTIONS, LightRailClient, getQuotesAction, makeSchemas, swapAction, swapLinkAction, transferStatusAction, } from '@lightrail-exchange/sdk';
const schemas = makeSchemas(z);
/** GOAT's EVM wallet as the minimal signer LightRail needs. */
export function signerFromWallet(wallet) {
    const chain = wallet.getChain();
    return {
        address: wallet.getAddress(),
        chainId: chain?.id,
        sendTransaction: async (tx) => {
            const { hash } = await wallet.sendTransaction({ to: tx.to, data: tx.data, value: tx.value });
            return hash;
        },
    };
}
export class LightRailPlugin extends PluginBase {
    client;
    constructor(options = {}) {
        super('lightrail', []);
        this.client = new LightRailClient(options);
    }
    supportsChain(chain) {
        return chain.type === 'evm';
    }
    getTools(wallet) {
        const client = this.client;
        return [
            createTool({ name: 'lightrail_get_quotes', description: DESCRIPTIONS.getQuotes, parameters: schemas.quotesInput }, (args) => getQuotesAction(client, args)),
            createTool({ name: 'lightrail_swap', description: DESCRIPTIONS.swap, parameters: schemas.swapInput }, (args) => swapAction(client, signerFromWallet(wallet), args)),
            createTool({ name: 'lightrail_swap_link', description: DESCRIPTIONS.swapLink, parameters: schemas.swapLinkInput }, (args) => swapLinkAction({ ...args, baseUrl: client.baseUrl })),
            createTool({ name: 'lightrail_transfer_status', description: DESCRIPTIONS.transferStatus, parameters: schemas.transferStatusInput }, (args) => transferStatusAction(client, args)),
        ];
    }
}
export const lightrail = (options = {}) => new LightRailPlugin(options);
//# sourceMappingURL=index.js.map
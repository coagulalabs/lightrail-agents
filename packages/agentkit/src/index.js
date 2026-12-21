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
import { ActionProvider } from '@coinbase/agentkit';
import { z } from 'zod';
import { DESCRIPTIONS, LightRailClient, getQuotesAction, makeSchemas, swapAction, swapLinkAction, transferStatusAction, } from '@lightrail-exchange/sdk';
const schemas = makeSchemas(z);
async function run(fn) {
    try {
        return JSON.stringify(await fn(), null, 2);
    }
    catch (err) {
        return `Error: ${err?.message || err}`;
    }
}
/** AgentKit's EVM wallet as the minimal signer LightRail needs. */
export function signerFromWallet(wallet) {
    const chainId = Number(wallet.getNetwork().chainId);
    return {
        address: wallet.getAddress(),
        chainId: Number.isFinite(chainId) ? chainId : undefined,
        sendTransaction: (tx) => wallet.sendTransaction({ to: tx.to, data: tx.data, value: tx.value }),
        waitForReceipt: (hash) => wallet.waitForTransactionReceipt(hash),
    };
}
export class LightRailActionProvider extends ActionProvider {
    client;
    constructor(options = {}) {
        super('lightrail', []);
        this.client = new LightRailClient(options);
    }
    getActions(wallet) {
        const client = this.client;
        return [
            {
                name: 'lightrail_get_quotes',
                description: DESCRIPTIONS.getQuotes,
                schema: schemas.quotesInput,
                invoke: (args) => run(() => getQuotesAction(client, args)),
            },
            {
                name: 'lightrail_swap',
                description: DESCRIPTIONS.swap,
                schema: schemas.swapInput,
                invoke: (args) => run(() => swapAction(client, signerFromWallet(wallet), args)),
            },
            {
                name: 'lightrail_swap_link',
                description: DESCRIPTIONS.swapLink,
                schema: schemas.swapLinkInput,
                invoke: (args) => run(() => swapLinkAction({ ...args, baseUrl: client.baseUrl })),
            },
            {
                name: 'lightrail_transfer_status',
                description: DESCRIPTIONS.transferStatus,
                schema: schemas.transferStatusInput,
                invoke: (args) => run(() => transferStatusAction(client, args)),
            },
        ];
    }
    /** EVM networks. LightRail checks the chain itself when quoting. */
    supportsNetwork(network) {
        return network.protocolFamily === "evm";
    }
}
export const lightrailActionProvider = (options = {}) => new LightRailActionProvider(options);
//# sourceMappingURL=index.js.map
/**
 * LightRail tools for the Vercel AI SDK.
 *
 *   import { generateText } from 'ai';
 *   import { lightrailTools } from '@lightrail-exchange/ai-sdk';
 *
 *   const { text } = await generateText({
 *     model,
 *     tools: lightrailTools(),            // quotes + swap links, no key needed
 *     prompt: 'Best way to move 500 USDC from Ethereum to Base?',
 *   });
 *
 * Give it an agent key and a signer to let the model swap from its own wallet:
 *
 *   lightrailTools({ apiKey: process.env.LIGHTRAIL_API_KEY, signer: signerFromViem(walletClient, publicClient) })
 */
import { tool } from 'ai';
import { z } from 'zod';
import { DESCRIPTIONS, LightRailClient, getQuotesAction, makeSchemas, swapAction, swapLinkAction, transferStatusAction, } from '@lightrail-exchange/sdk';
const schemas = makeSchemas(z);
/** A viem WalletClient (with an account and chain) as the signer LightRail needs. */
export function signerFromViem(walletClient, publicClient) {
    const account = walletClient.account;
    if (!account)
        throw new Error('The viem WalletClient needs an account');
    return {
        address: account.address,
        chainId: walletClient.chain?.id,
        sendTransaction: (tx) => walletClient.sendTransaction({ account, chain: walletClient.chain, to: tx.to, data: tx.data, value: tx.value }),
        waitForReceipt: publicClient ? (hash) => publicClient.waitForTransactionReceipt({ hash }) : undefined,
    };
}
export function lightrailTools(options = {}) {
    const client = new LightRailClient(options);
    const tools = {
        lightrail_get_quotes: tool({
            description: DESCRIPTIONS.getQuotes,
            inputSchema: schemas.quotesInput,
            execute: async (args) => getQuotesAction(client, args),
        }),
        lightrail_swap_link: tool({
            description: DESCRIPTIONS.swapLink,
            inputSchema: schemas.swapLinkInput,
            execute: async (args) => swapLinkAction({ ...args, baseUrl: client.baseUrl }),
        }),
    };
    if (options.apiKey) {
        tools.lightrail_transfer_status = tool({
            description: DESCRIPTIONS.transferStatus,
            inputSchema: schemas.transferStatusInput,
            execute: async (args) => transferStatusAction(client, args),
        });
    }
    if (options.apiKey && options.signer) {
        const signer = options.signer;
        tools.lightrail_swap = tool({
            description: DESCRIPTIONS.swap,
            inputSchema: schemas.swapInput,
            execute: async (args) => swapAction(client, signer, args),
        });
    }
    return tools;
}
//# sourceMappingURL=index.js.map
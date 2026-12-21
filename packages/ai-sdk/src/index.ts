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
import { tool, type Tool } from 'ai';
import { z } from 'zod';
import {
  DESCRIPTIONS,
  LightRailClient,
  getQuotesAction,
  makeSchemas,
  swapAction,
  swapLinkAction,
  transferStatusAction,
  type EvmSigner,
  type LightRailOptions,
} from '@lightrail-exchange/sdk';

const schemas = makeSchemas(z);

export interface LightRailToolsOptions extends LightRailOptions {
  /** The wallet the model may swap from. Without it, no swap tool is offered. */
  signer?: EvmSigner;
}

/** Structural types, so this package needs no viem dependency. */
interface ViemWalletLike {
  account?: { address: string } | null;
  chain?: { id: number } | null;
  sendTransaction(args: any): Promise<string>;
}
interface ViemPublicLike {
  waitForTransactionReceipt(args: { hash: any }): Promise<unknown>;
}

/** A viem WalletClient (with an account and chain) as the signer LightRail needs. */
export function signerFromViem(walletClient: ViemWalletLike, publicClient?: ViemPublicLike): EvmSigner {
  const account = walletClient.account;
  if (!account) throw new Error('The viem WalletClient needs an account');
  return {
    address: account.address,
    chainId: walletClient.chain?.id,
    sendTransaction: (tx) =>
      walletClient.sendTransaction({ account, chain: walletClient.chain, to: tx.to, data: tx.data, value: tx.value }),
    waitForReceipt: publicClient ? (hash) => publicClient.waitForTransactionReceipt({ hash }) : undefined,
  };
}

export function lightrailTools(options: LightRailToolsOptions = {}): Record<string, Tool> {
  const client = new LightRailClient(options);
  const tools: Record<string, Tool> = {
    lightrail_get_quotes: tool({
      description: DESCRIPTIONS.getQuotes,
      inputSchema: schemas.quotesInput,
      execute: async (args: z.infer<typeof schemas.quotesInput>) => getQuotesAction(client, args),
    }),
    lightrail_swap_link: tool({
      description: DESCRIPTIONS.swapLink,
      inputSchema: schemas.swapLinkInput,
      execute: async (args: z.infer<typeof schemas.swapLinkInput>) => swapLinkAction({ ...args, baseUrl: client.baseUrl }),
    }),
  };
  if (options.apiKey) {
    tools.lightrail_transfer_status = tool({
      description: DESCRIPTIONS.transferStatus,
      inputSchema: schemas.transferStatusInput,
      execute: async (args: z.infer<typeof schemas.transferStatusInput>) => transferStatusAction(client, args),
    });
  }
  if (options.apiKey && options.signer) {
    const signer = options.signer;
    tools.lightrail_swap = tool({
      description: DESCRIPTIONS.swap,
      inputSchema: schemas.swapInput,
      execute: async (args: z.infer<typeof schemas.swapInput>) => swapAction(client, signer, args),
    });
  }
  return tools;
}

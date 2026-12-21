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
import { PluginBase, createTool, type Chain } from '@goat-sdk/core';
import type { EVMWalletClient } from '@goat-sdk/wallet-evm';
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

/** GOAT's EVM wallet as the minimal signer LightRail needs. */
export function signerFromWallet(wallet: EVMWalletClient): EvmSigner {
  const chain = wallet.getChain();
  return {
    address: wallet.getAddress(),
    chainId: chain?.id,
    sendTransaction: async (tx) => {
      const { hash } = await wallet.sendTransaction({ to: tx.to, data: tx.data as `0x${string}`, value: tx.value });
      return hash;
    },
  };
}

export class LightRailPlugin extends PluginBase<EVMWalletClient> {
  readonly client: LightRailClient;

  constructor(options: LightRailOptions = {}) {
    super('lightrail', []);
    this.client = new LightRailClient(options);
  }

  supportsChain(chain: Chain): boolean {
    return chain.type === 'evm';
  }

  getTools(wallet: EVMWalletClient) {
    const client = this.client;
    return [
      createTool({ name: 'lightrail_get_quotes', description: DESCRIPTIONS.getQuotes, parameters: schemas.quotesInput }, (args: z.infer<typeof schemas.quotesInput>) =>
        getQuotesAction(client, args)
      ),
      createTool({ name: 'lightrail_swap', description: DESCRIPTIONS.swap, parameters: schemas.swapInput }, (args: z.infer<typeof schemas.swapInput>) =>
        swapAction(client, signerFromWallet(wallet), args)
      ),
      createTool({ name: 'lightrail_swap_link', description: DESCRIPTIONS.swapLink, parameters: schemas.swapLinkInput }, (args: z.infer<typeof schemas.swapLinkInput>) =>
        swapLinkAction({ ...args, baseUrl: client.baseUrl })
      ),
      createTool(
        { name: 'lightrail_transfer_status', description: DESCRIPTIONS.transferStatus, parameters: schemas.transferStatusInput },
        (args: z.infer<typeof schemas.transferStatusInput>) => transferStatusAction(client, args)
      ),
    ];
  }
}

export const lightrail = (options: LightRailOptions = {}) => new LightRailPlugin(options);

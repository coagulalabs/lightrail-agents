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

async function run(fn: () => Promise<unknown> | unknown): Promise<string> {
  try {
    return JSON.stringify(await fn(), null, 2);
  } catch (err: any) {
    return `Error: ${err?.message || err}`;
  }
}

/** AgentKit's EVM wallet as the minimal signer LightRail needs. */
export function signerFromWallet(wallet: EvmWalletProvider): EvmSigner {
  const chainId = Number(wallet.getNetwork().chainId);
  return {
    address: wallet.getAddress(),
    chainId: Number.isFinite(chainId) ? chainId : undefined,
    sendTransaction: (tx) =>
      wallet.sendTransaction({ to: tx.to as `0x${string}`, data: tx.data as `0x${string}`, value: tx.value }),
    waitForReceipt: (hash) => wallet.waitForTransactionReceipt(hash as `0x${string}`),
  };
}

export class LightRailActionProvider extends ActionProvider<EvmWalletProvider> {
  readonly client: LightRailClient;

  constructor(options: LightRailOptions = {}) {
    super('lightrail', []);
    this.client = new LightRailClient(options);
  }

  getActions(wallet: EvmWalletProvider): Action[] {
    const client = this.client;
    return [
      {
        name: 'lightrail_get_quotes',
        description: DESCRIPTIONS.getQuotes,
        schema: schemas.quotesInput,
        invoke: (args: z.infer<typeof schemas.quotesInput>) => run(() => getQuotesAction(client, args)),
      },
      {
        name: 'lightrail_swap',
        description: DESCRIPTIONS.swap,
        schema: schemas.swapInput,
        invoke: (args: z.infer<typeof schemas.swapInput>) => run(() => swapAction(client, signerFromWallet(wallet), args)),
      },
      {
        name: 'lightrail_swap_link',
        description: DESCRIPTIONS.swapLink,
        schema: schemas.swapLinkInput,
        invoke: (args: z.infer<typeof schemas.swapLinkInput>) => run(() => swapLinkAction({ ...args, baseUrl: client.baseUrl })),
      },
      {
        name: 'lightrail_transfer_status',
        description: DESCRIPTIONS.transferStatus,
        schema: schemas.transferStatusInput,
        invoke: (args: z.infer<typeof schemas.transferStatusInput>) => run(() => transferStatusAction(client, args)),
      },
    ];
  }

  /** EVM networks. LightRail checks the chain itself when quoting. */
  supportsNetwork(network: Network): boolean {
    return network.protocolFamily === "evm";
  }
}

export const lightrailActionProvider = (options: LightRailOptions = {}) => new LightRailActionProvider(options);

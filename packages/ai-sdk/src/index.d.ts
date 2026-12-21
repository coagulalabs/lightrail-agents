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
import { type Tool } from 'ai';
import { type EvmSigner, type LightRailOptions } from '@lightrail-exchange/sdk';
export interface LightRailToolsOptions extends LightRailOptions {
    /** The wallet the model may swap from. Without it, no swap tool is offered. */
    signer?: EvmSigner;
}
/** Structural types, so this package needs no viem dependency. */
interface ViemWalletLike {
    account?: {
        address: string;
    } | null;
    chain?: {
        id: number;
    } | null;
    sendTransaction(args: any): Promise<string>;
}
interface ViemPublicLike {
    waitForTransactionReceipt(args: {
        hash: any;
    }): Promise<unknown>;
}
/** A viem WalletClient (with an account and chain) as the signer LightRail needs. */
export declare function signerFromViem(walletClient: ViemWalletLike, publicClient?: ViemPublicLike): EvmSigner;
export declare function lightrailTools(options?: LightRailToolsOptions): Record<string, Tool>;
export {};

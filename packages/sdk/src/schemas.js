/**
 * Zod schemas for the shared actions, built from whichever zod the host
 * framework uses (AgentKit and GOAT are on zod 3, the AI SDK and ElizaOS
 * accept 4). Pass in that zod's `z`; only the API common to both is used.
 */
export function makeSchemas(z) {
    const chainId = (what) => z.number().int().positive().describe(what);
    const token = (what) => z.string().min(1).describe(`${what}: a symbol like USDC, or a token address. Use 0x0000000000000000000000000000000000000000 for the chain's native coin.`);
    const swapInput = z.object({
        fromChainId: chainId('Chain the tokens leave from, e.g. 1 Ethereum, 8453 Base, 42161 Arbitrum, 10 Optimism, 137 Polygon, 56 BNB Chain'),
        toChainId: chainId('Destination chain. Omit for a same-chain swap.').optional(),
        fromToken: token('Token to sell'),
        toToken: token('Token to receive'),
        amount: z.string().regex(/^\d+(\.\d+)?$/).describe('How much of fromToken, as a human decimal like "25" or "0.1"'),
        fromDecimals: z.number().int().min(0).max(36).optional().describe("Only for a token address LightRail doesn't list"),
        toDecimals: z.number().int().min(0).max(36).optional().describe("Only for a token address LightRail doesn't list"),
        slippageBps: z.number().int().min(1).max(5000).optional().describe('Max slippage in basis points; default 100 (1%)'),
    });
    const quotesInput = swapInput.extend({
        limit: z.number().int().min(1).max(10).optional().describe('How many routes to return; default 3'),
    });
    const swapLinkInput = z.object({
        fromChainId: chainId('Chain the tokens leave from'),
        toChainId: chainId('Destination chain. Omit for a same-chain swap.').optional(),
        fromToken: token('Token to sell'),
        toToken: token('Token to receive'),
        amount: z.string().regex(/^\d+(\.\d+)?$/).optional().describe('Optional human amount of fromToken'),
        referrer: z
            .string()
            .regex(/^0x[0-9a-fA-F]{40}$/)
            .optional()
            .describe('Optional 0x wallet credited for trades made through the link within 30 days'),
    });
    const transferStatusInput = z.object({
        txHash: z.string().min(1).describe('Hash of the transaction on the source chain'),
        fromChainId: chainId('Source chain'),
        toChainId: chainId('Destination chain'),
    });
    return { swapInput, quotesInput, swapLinkInput, transferStatusInput };
}
//# sourceMappingURL=schemas.js.map
/**
 * Zod schemas for the shared actions, built from whichever zod the host
 * framework uses (AgentKit and GOAT are on zod 3, the AI SDK and ElizaOS
 * accept 4). Pass in that zod's `z`; only the API common to both is used.
 */
type Z = any;
export declare function makeSchemas(z: Z): {
    swapInput: any;
    quotesInput: any;
    swapLinkInput: any;
    transferStatusInput: any;
};
export {};

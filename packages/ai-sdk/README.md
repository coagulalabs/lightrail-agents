# @lightrail-exchange/ai-sdk

[LightRail](https://www.lightrail.exchange) tools for the [Vercel AI SDK](https://ai-sdk.dev): best-route swap and bridge quotes across every major DEX and bridge aggregator, prefilled swap links, and (with a key and a wallet) swaps from the agent's own wallet.

```ts
import { generateText } from 'ai';
import { lightrailTools } from '@lightrail-exchange/ai-sdk';

const { text } = await generateText({
  model,
  tools: lightrailTools(), // quotes + swap links, no key
  prompt: 'What is the best route for 500 USDC from Arbitrum to Base?',
});
```

To let the model trade, pass a key and a signer:

```ts
import { lightrailTools, signerFromViem } from '@lightrail-exchange/ai-sdk';

const tools = lightrailTools({
  apiKey: process.env.LIGHTRAIL_API_KEY,
  signer: signerFromViem(walletClient, publicClient),
});
```

Keys come from [lightrail.exchange/agent-keys](https://www.lightrail.exchange/agent-keys) with spending caps.

Fees: free to use. Swaps and bridges carry LightRail's fee of at most 0.5% (stated as `feeBps` in every quote), plus any fee the route's own source adds, and network gas paid by the sending wallet. MIT

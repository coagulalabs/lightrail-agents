# @lightrail-exchange/goat

LightRail plugin for the [GOAT SDK](https://github.com/goat-sdk/goat): best-route swaps and cross-chain bridges across every major DEX and bridge aggregator, signed by the agent's own EVM wallet. LightRail never holds funds.

```ts
import { getOnChainTools } from '@goat-sdk/adapter-vercel-ai';
import { viem } from '@goat-sdk/wallet-viem';
import { lightrail } from '@lightrail-exchange/goat';

const tools = await getOnChainTools({
  wallet: viem(walletClient),
  plugins: [lightrail({ apiKey: process.env.LIGHTRAIL_API_KEY })],
});
```

Tools: `lightrail_get_quotes` and `lightrail_swap_link` (no key), `lightrail_swap` and `lightrail_transfer_status` (agent key from [lightrail.exchange/agent-keys](https://www.lightrail.exchange/agent-keys)).

Fees: free to use. Swaps and bridges carry LightRail's fee of at most 0.5% (stated as `feeBps` in every quote), plus any fee the route's own source adds, and network gas paid by the sending wallet. MIT

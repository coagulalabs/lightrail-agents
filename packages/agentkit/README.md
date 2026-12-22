# @lightrail-exchange/agentkit

LightRail action provider for [Coinbase AgentKit](https://github.com/coinbase/agentkit). Your agent gets best-route swaps and cross-chain bridges across every major DEX and bridge aggregator, signed by its own AgentKit wallet. LightRail never holds funds.

```ts
import { AgentKit } from '@coinbase/agentkit';
import { lightrailActionProvider } from '@lightrail-exchange/agentkit';

const agentkit = await AgentKit.from({
  walletProvider,
  actionProviders: [lightrailActionProvider({ apiKey: process.env.LIGHTRAIL_API_KEY })],
});
```

| Action | Key? | |
| --- | --- | --- |
| `lightrail_get_quotes` | no | Live routes ranked by output |
| `lightrail_swap_link` | no | Prefilled swap link for a person to sign |
| `lightrail_swap` | yes | Swap or bridge from the agent wallet (EVM) |
| `lightrail_transfer_status` | yes | Has the bridge transfer arrived |

Keys come from [lightrail.exchange/agent-keys](https://www.lightrail.exchange/agent-keys) with spending caps.

Fees: free to use. Swaps and bridges carry LightRail's fee of at most 0.5% (stated as `feeBps` in every quote), plus any fee the route's own source adds, and network gas paid by the sending wallet. MIT

# @lightrail-exchange/plugin-lightrail

[LightRail](https://www.lightrail.exchange) plugin for [ElizaOS](https://github.com/elizaOS/eliza). Your agent can quote any swap or cross-chain bridge across every major DEX and bridge aggregator, and hand people a prefilled LightRail link to sign in their own wallet. No key, no custody.

```ts
import { lightrailPlugin } from '@lightrail-exchange/plugin-lightrail';

export const character = { name: 'Trader', plugins: [lightrailPlugin] /* ... */ };
```

Actions:

- `LIGHTRAIL_GET_QUOTES`: "what do I get for 100 USDC to ETH on Base?"
- `LIGHTRAIL_SWAP_LINK`: "give me a link to bridge 50 USDC from Arbitrum to Base"

Settings (all optional): `LIGHTRAIL_API_KEY`, `LIGHTRAIL_REFERRER` (a 0x wallet credited for trades made through the agent's links), `LIGHTRAIL_BASE_URL`.

Fees: free to use. Swaps and bridges carry LightRail's fee of at most 0.5% (stated as `feeBps` in every quote), plus any fee the route's own source adds, and network gas paid by the sending wallet. MIT

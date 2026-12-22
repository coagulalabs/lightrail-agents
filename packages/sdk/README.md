# @lightrail-exchange/sdk

Small TypeScript client for [LightRail](https://www.lightrail.exchange), the non-custodial cross-chain swap and bridge router. The AgentKit, GOAT, ElizaOS and AI SDK plugins are built on it.

```ts
import { LightRailClient, getQuotesAction, swapLinkAction } from '@lightrail-exchange/sdk';

const client = new LightRailClient(); // no key needed for quotes
const out = await getQuotesAction(client, { fromChainId: 8453, fromToken: 'USDC', toToken: 'ETH', amount: '25' });
console.log(out.quotes[0]); // { route: '1inch', expectedOut: '0.0168 ETH', ... }

swapLinkAction({ fromChainId: 42161, toChainId: 8453, fromToken: 'USDC', toToken: 'USDC', amount: '50' }).url;
```

`swapAction(client, signer, input)` quotes, builds and sends the best route from any EVM signer (`{ address, chainId, sendTransaction, waitForReceipt? }`). It needs an agent key with the `build` scope from [lightrail.exchange/agent-keys](https://www.lightrail.exchange/agent-keys), and sends nothing if the simulation reverts or the allowance can't be read.

`client.callTool(name, args)` reaches any of LightRail's MCP tools directly.

Fees: free to use. Swaps and bridges carry LightRail's fee of at most 0.5% (stated as `feeBps` in every quote), plus any fee the route's own source adds, and network gas paid by the sending wallet. MIT

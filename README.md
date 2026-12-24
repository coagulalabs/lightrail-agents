# LightRail for AI agents

[![LightRail MCP server](https://mcprush.com/badge/lightrail-mcp/card.svg)](https://mcprush.com/to/lightrail-mcp?ref=badge)

[LightRail](https://www.lightrail.exchange) finds the best route for a token swap or cross-chain bridge by asking every major DEX and bridge aggregator at once, then hands back an unsigned, pre-simulated transaction for the agent's own wallet to sign. It never holds funds.

This repo has the MCP server and drop-in plugins for the agent frameworks builders already use. Quotes and swap links need **no API key**.

| Package | For | Install |
| --- | --- | --- |
| [`@lightrail-exchange/mcp`](packages/mcp) | Claude, Cursor, any MCP client (stdio) | `npx -y @lightrail-exchange/mcp` |
| [`@lightrail-exchange/agentkit`](packages/agentkit) | Coinbase AgentKit action provider | `npm i @lightrail-exchange/agentkit` |
| [`@lightrail-exchange/goat`](packages/goat) | GOAT SDK plugin | `npm i @lightrail-exchange/goat` |
| [`@lightrail-exchange/plugin-lightrail`](packages/eliza) | ElizaOS plugin | `npm i @lightrail-exchange/plugin-lightrail` |
| [`@lightrail-exchange/ai-sdk`](packages/ai-sdk) | Vercel AI SDK tools | `npm i @lightrail-exchange/ai-sdk` |
| [`@lightrail-exchange/sdk`](packages/sdk) | Plain TypeScript client the others share | `npm i @lightrail-exchange/sdk` |

## MCP server

LightRail is a remote MCP server. Clients that speak Streamable HTTP can connect straight to it:

```
https://www.lightrail.exchange/api/agent/mcp
```

For clients that only run local (stdio) servers, add this to the client's MCP config:

```json
{
  "mcpServers": {
    "lightrail": {
      "command": "npx",
      "args": ["-y", "@lightrail-exchange/mcp"],
      "env": { "LIGHTRAIL_API_KEY": "optional" }
    }
  }
}
```

Without a key you get `lightrail_list_chains`, `lightrail_list_tokens` and `lightrail_get_quotes` (10 calls a minute). With an agent key from [lightrail.exchange/agent-keys](https://www.lightrail.exchange/agent-keys) you also get transaction building, transfer status, staking, portfolio and market data tools, with spending caps you set.

It is listed in the official MCP Registry as `io.github.coagulalabs/lightrail`.

## Tools every plugin exposes

| Tool | Key? | What it does |
| --- | --- | --- |
| `lightrail_get_quotes` | no | Live routes ranked by what you actually receive, with minimum out, USD value and time |
| `lightrail_swap_link` | no | A LightRail link with the swap filled in, for a person to sign. Optional `referrer` wallet is credited for trades made through it |
| `lightrail_swap` | yes | Quotes, builds and sends the best route from the agent's own EVM wallet, approving the exact amount first when needed. Refuses routes that fail simulation |
| `lightrail_transfer_status` | yes | Whether a cross-chain transfer has arrived |

Chains include Ethereum, Base, Arbitrum, Optimism, Polygon, BNB Chain, Avalanche and more; `lightrail_list_chains` has the full list. Tokens can be symbols (`USDC`) or addresses; amounts are human decimals (`"25"`).

## Fees

- The packages, quotes, swap links and the MCP server cost nothing to use.
- **Swaps and bridges:** LightRail's fee is at most **0.5%** of the amount sold. It goes to LightRail's fee wallet, and every quote response states it (`feeBps`, currently 50). Some routes add their own source's fee as well. Rubic routes, for example, total 1%: 0.5% to LightRail and 0.5% to Rubic.
- **Network gas** is paid by the wallet that sends the transaction. Quotes estimate it.
- A referrer wallet named in a swap link gets credit for the trade. That changes nothing in what the trader pays.

## More

- Machine-readable docs: [llms.txt](https://www.lightrail.exchange/llms.txt), [OpenAPI](https://www.lightrail.exchange/openapi.json), [A2A agent card](https://www.lightrail.exchange/.well-known/agent-card.json)
- On-chain identity: ERC-8004 agent #1239605 on Base, #58072 on Ethereum
- On X: [@TeamLightRail](https://x.com/TeamLightRail)

## Development

```
npm install
npm test            # builds and runs unit tests against a mocked endpoint
npm run test:live   # also hits the real endpoint (keyless)
```

MIT licensed.

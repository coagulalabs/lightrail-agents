# @lightrail-exchange/mcp

[![LightRail MCP server](https://mcprush.com/badge/lightrail-mcp/card.svg)](https://mcprush.com/to/lightrail-mcp?ref=badge)

[LightRail](https://www.lightrail.exchange) as a stdio MCP server: best-route swap and bridge quotes across every major DEX and bridge aggregator, and unsigned, pre-simulated transactions for your agent's own wallet. Non-custodial.

```json
{
  "mcpServers": {
    "lightrail": { "command": "npx", "args": ["-y", "@lightrail-exchange/mcp"] }
  }
}
```

It forwards to the hosted server at `https://www.lightrail.exchange/api/agent/mcp`, which Streamable HTTP clients can also use directly.

- No key: `lightrail_list_chains`, `lightrail_list_tokens`, `lightrail_get_quotes`.
- Set `LIGHTRAIL_API_KEY` (from [lightrail.exchange/agent-keys](https://www.lightrail.exchange/agent-keys)) for transaction building, transfer status, staking, portfolio and market data tools.
- `LIGHTRAIL_MCP_URL` overrides the endpoint.

Registry name: `io.github.coagulalabs/lightrail`.

Fees: free to use. Swaps and bridges carry LightRail's fee of at most 0.5% (stated as `feeBps` in every quote), plus any fee the route's own source adds, and network gas paid by the sending wallet. MIT

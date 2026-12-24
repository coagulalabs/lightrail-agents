# Installing the LightRail MCP server

LightRail is a hosted, remote MCP server. Nothing needs to be cloned or built.

**If the client supports remote (Streamable HTTP) servers**, add:

```json
{
  "mcpServers": {
    "lightrail": { "url": "https://www.lightrail.exchange/api/agent/mcp" }
  }
}
```

**If the client only runs local (stdio) servers**, use the npm bridge (Node 20+):

```json
{
  "mcpServers": {
    "lightrail": { "command": "npx", "args": ["-y", "@lightrail-exchange/mcp"] }
  }
}
```

No API key is needed for `lightrail_list_chains`, `lightrail_list_tokens` and `lightrail_get_quotes`. For the other tools (building transactions, transfer status, portfolio, and more), the user mints an agent key at https://www.lightrail.exchange/agent-keys and sets it as `LIGHTRAIL_API_KEY` in `env` (stdio) or as an `Authorization: Bearer` header (remote).

To check it works, call `lightrail_get_quotes` with `{"fromChainId": 8453, "toChainId": 8453, "fromTokenAddress": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "toTokenAddress": "0x0000000000000000000000000000000000000000", "fromDecimals": 6, "toDecimals": 18, "fromAmount": "25000000"}` (25 USDC to ETH on Base).

LightRail never holds funds or signs: tools return unsigned transactions for the user's own wallet.

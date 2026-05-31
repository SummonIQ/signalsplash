# SignalSplash MCP Server

MCP tools for reading SignalSplash analytics through the public Pro API.

Production users should use the hosted endpoint instead of running this package:

```text
https://signalsplash.com/api/mcp
Authorization: Bearer <SIGNALSPLASH_API_KEY>
```

This workspace package remains useful for local development and protocol testing.

## Configuration

Set an API key from the SignalSplash dashboard settings page:

```bash
export SIGNALSPLASH_API_KEY="ss_live_..."
```

Optional configuration:

```bash
export SIGNALSPLASH_BASE_URL="https://signalsplash.com"
```

## Run

```bash
bun --cwd apps/mcp-server start
```

## Tools

- `signalsplash_get_overview`
- `signalsplash_get_summary`
- `signalsplash_get_daily`
- `signalsplash_get_events`
- `signalsplash_get_users`
- `signalsplash_get_sessions`
- `signalsplash_get_activity_heatmap`
- `signalsplash_get_funnel`
- `signalsplash_get_traffic_sources`
- `signalsplash_get_web_vitals`
- `signalsplash_get_clickstream`

All app-scoped tools accept `appId`; most also accept `from` and `to` Unix
millisecond timestamps. The overview tool returns the same combined datasets
used by the SignalSplash overview dashboard.

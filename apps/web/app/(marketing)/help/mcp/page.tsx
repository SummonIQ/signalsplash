import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ProseLayout, ProseH1, ProseH2, ProseP, ProseUl, ProseLi, ProseMeta,
} from '../../components/prose-layout';

export const metadata: Metadata = {
  title: 'MCP Server',
  description: 'Configure the SignalSplash MCP server for AI agents and local tools.',
};

export default function McpHelpPage() {
  return (
    <ProseLayout backHref="/help" backLabel="Back to Help Center">
      <ProseH1>Hosted SignalSplash MCP</ProseH1>
      <ProseP>
        SignalSplash hosts an MCP endpoint for Pro accounts, so AI agents and
        local tooling can read your analytics without running a local server.
      </ProseP>
      <ProseMeta date="2026-05-26" />

      <ProseH2 id="requirements">Requirements</ProseH2>
      <ProseUl>
        <ProseLi>A SignalSplash Pro account</ProseLi>
        <ProseLi>An API key from <Link href="/all/settings" className="text-cyan-400 hover:underline">dashboard settings</Link></ProseLi>
        <ProseLi>An MCP client that supports Streamable HTTP and bearer-token headers</ProseLi>
      </ProseUl>

      <ProseH2 id="configuration">Endpoint</ProseH2>
      <ProseP>
        Configure your MCP client with the hosted endpoint and pass your Pro API key
        as a bearer token.
      </ProseP>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`URL: https://signalsplash.com/api/mcp
Authorization: Bearer ss_live_...`}
      </pre>

      <ProseH2 id="example">Example JSON config</ProseH2>
      <pre className="mb-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm text-cyan-300">
        {`{
  "servers": {
    "signalsplash": {
      "url": "https://signalsplash.com/api/mcp",
      "headers": {
        "Authorization": "Bearer ss_live_..."
      }
    }
  }
}`}
      </pre>

      <ProseH2 id="tools">Available tools</ProseH2>
      <ProseUl>
        <ProseLi><code className="text-cyan-400">signalsplash_get_overview</code> — combined dashboard bundle for decision making</ProseLi>
        <ProseLi><code className="text-cyan-400">signalsplash_get_summary</code> and <code className="text-cyan-400">signalsplash_get_daily</code> — high-level KPIs and trends</ProseLi>
        <ProseLi><code className="text-cyan-400">signalsplash_get_events</code>, <code className="text-cyan-400">signalsplash_get_users</code>, and <code className="text-cyan-400">signalsplash_get_sessions</code> — granular raw slices</ProseLi>
        <ProseLi><code className="text-cyan-400">signalsplash_get_activity_heatmap</code>, <code className="text-cyan-400">signalsplash_get_funnel</code>, <code className="text-cyan-400">signalsplash_get_traffic_sources</code>, and <code className="text-cyan-400">signalsplash_get_web_vitals</code> — focused analytic views</ProseLi>
        <ProseLi><code className="text-cyan-400">signalsplash_get_clickstream</code> — ordered event path for one session</ProseLi>
      </ProseUl>
    </ProseLayout>
  );
}

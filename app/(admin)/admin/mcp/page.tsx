import type { Metadata } from "next";
import { Bot, ShieldCheck, Wrench } from "lucide-react";

import { adminGetMcpClients } from "@/app/data/admin/get-mcp-clients";
import CopyButton from "@/components/ui/copy-button";
import { Card, CardContent } from "@/components/ui/card";
import { MCP_RESOURCE } from "@/lib/mcp/config";
import { getMcpToolCatalog } from "@/lib/mcp/tools/registry";
import { McpTabs } from "./_components/mcp-tabs";

export const metadata: Metadata = {
  title: "MCP",
  description:
    "Review authorized MCP clients and inspect the tools this server exposes.",
};

export default async function MCPPage() {
  const clients = await adminGetMcpClients();
  const tools = getMcpToolCatalog();
  const authorizedCount = clients.filter((client) => client.consent).length;

  const stats = [
    {
      label: "Authorized clients",
      value: authorizedCount,
      icon: ShieldCheck,
    },
    {
      label: "Registered clients",
      value: clients.length,
      icon: Bot,
    },
    {
      label: "Available tools",
      value: tools.length,
      icon: Wrench,
    },
  ];

  return (
    <div className="@container/main">
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-xl font-bold">MCP access</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            MCP clients you have authorized and the tools this server exposes.
          </p>
        </div>
        <div className="flex min-w-0 items-center gap-2 rounded-md border bg-muted/40 py-1.5 pl-3 pr-1.5">
          <span className="shrink-0 text-xs font-medium text-muted-foreground">
            Resource
          </span>
          <code className="min-w-0 truncate font-mono text-xs">
            {MCP_RESOURCE}
          </code>
          <CopyButton
            text={MCP_RESOURCE}
            className="size-7 shrink-0 rounded-sm"
          />
        </div>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <Card key={stat.label}>
              <CardContent className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center">
                  <Icon className="size-4" />
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    {stat.label}
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-semibold">{stat.value}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <McpTabs clients={clients} tools={tools} resourceUrl={MCP_RESOURCE} />
    </div>
  );
}

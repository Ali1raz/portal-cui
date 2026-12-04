"use client";

import { useState } from "react";
import { Bot, Wrench } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AdminMcpClientRow } from "@/app/data/admin/get-mcp-clients";
import type { McpToolCatalogEntry } from "@/lib/mcp/tools/registry";
import { McpClientsTable } from "./mcp-clients-table";
import { McpToolsList } from "./mcp-tools-list";

export function McpTabs({
  clients,
  tools,
  resourceUrl,
}: {
  clients: AdminMcpClientRow[];
  tools: McpToolCatalogEntry[];
  resourceUrl: string;
}) {
  const [tab, setTab] = useState("clients");
  const authorizedCount = clients.filter((client) => client.consent).length;

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="h-auto w-full justify-start overflow-x-auto sm:w-fit">
        <TabsTrigger value="clients" className="gap-1.5 px-3">
          <Bot className="size-3.5" />
          Clients
          <Badge variant="secondary" size="xs">
            {authorizedCount}
          </Badge>
        </TabsTrigger>
        <TabsTrigger value="tools" className="gap-1.5 px-3">
          <Wrench className="size-3.5" />
          Tools
          <Badge variant="secondary" size="xs">
            {tools.length}
          </Badge>
        </TabsTrigger>
      </TabsList>
      <TabsContent value="clients" className="mt-4">
        <McpClientsTable clients={clients} resourceUrl={resourceUrl} />
      </TabsContent>
      <TabsContent value="tools" className="mt-4">
        <McpToolsList tools={tools} />
      </TabsContent>
    </Tabs>
  );
}

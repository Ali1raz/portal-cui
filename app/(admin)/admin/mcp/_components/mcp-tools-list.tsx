"use client";

import { Braces, Wrench } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { McpToolCatalogEntry } from "@/lib/mcp/tools/registry";

export function McpToolsList({ tools }: { tools: McpToolCatalogEntry[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {tools.map((tool) => {
        const properties = tool.propertyNames;

        return (
          <Card key={tool.name}>
            <CardHeader>
              <div className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted">
                  <Wrench className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <CardTitle className="truncate">{tool.title}</CardTitle>
                  <CardDescription>{tool.name}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                {tool.description}
              </p>
              <div className="flex flex-wrap gap-1">
                {tool.requiredScopes.map((scope) => (
                  <Badge
                    key={scope}
                    variant="info"
                    appearance="light"
                    size="xs"
                  >
                    {scope}
                  </Badge>
                ))}
                {properties.length === 0 ? (
                  <Badge variant="outline" size="xs">
                    no arguments
                  </Badge>
                ) : (
                  properties.map((property) => (
                    <Badge key={property} variant="outline" size="xs">
                      {property}
                    </Badge>
                  ))
                )}
              </div>
              <details className="mt-auto rounded-md border bg-muted/30">
                <summary className="flex cursor-pointer items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-muted-foreground">
                  <Braces className="size-3" />
                  Input schema
                </summary>
                <pre className="max-h-52 overflow-auto border-t p-2.5 text-[11px] leading-relaxed">
                  {tool.inputSchemaJson}
                </pre>
              </details>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

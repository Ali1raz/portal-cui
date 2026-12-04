"use client";

import { format } from "date-fns";
import {
  Bot,
  ExternalLink,
  KeyRound,
  Plus,
  ShieldCheck,
  ShieldQuestion,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AdminMcpClientRow } from "@/app/data/admin/get-mcp-clients";
import { RevokeAccessDialog } from "./revoke-access-dialog";

export function McpClientsTable({
  clients,
  resourceUrl,
}: {
  clients: AdminMcpClientRow[];
  resourceUrl: string;
}) {
  if (clients.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Empty>
            <EmptyMedia variant="icon">
              <Bot className="size-6" />
            </EmptyMedia>
            <EmptyHeader>
              <EmptyTitle>No MCP clients yet</EmptyTitle>
            </EmptyHeader>
            <EmptyContent>
              <div className="w-full rounded-md border bg-muted/40 p-3 text-left">
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  Server URL
                </p>
                <code className="block overflow-x-auto text-xs">
                  {resourceUrl}
                </code>
              </div>
            </EmptyContent>
          </Empty>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-muted-foreground" />
              MCP clients
            </CardTitle>
          </div>
          <Badge variant="outline" size="sm">
            <KeyRound className="size-3" />
            {resourceUrl.replace(/^https?:\/\//, "")}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="px-0 sm:px-6">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="pl-4 sm:pl-0">Client</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Scopes</TableHead>
              <TableHead>Last used</TableHead>
              <TableHead className="pr-4 text-right sm:pr-0">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {clients.map((client) => {
              let name = client.name?.trim() ?? "";

              if (!name) {
                const url =
                  client.uri ?? (client.isCimd ? client.clientId : null);

                if (url) {
                  try {
                    name = new URL(url).hostname;
                  } catch {
                    // Fall back to the client id when the URL is malformed.
                  }
                }
              }

              if (!name) {
                name =
                  client.clientId.length > 28
                    ? `${client.clientId.slice(0, 28)}…`
                    : client.clientId;
              }

              const scopes = client.consent?.scopes ?? client.registeredScopes;
              const visibleScopes = scopes.slice(0, 3);
              const hiddenScopeCount = scopes.length - visibleScopes.length;

              return (
                <TableRow key={client.id}>
                  <TableCell className="pl-4 sm:pl-0">
                    <div className="flex items-center gap-3">
                      <Avatar className="size-9 rounded-md">
                        {client.icon ? (
                          <AvatarImage src={client.icon} alt={name} />
                        ) : null}
                        <AvatarFallback className="rounded-md">
                          <Bot className="size-4" />
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-medium">{name}</span>
                          {client.uri ? (
                            <a
                              href={client.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="text-muted-foreground hover:text-foreground"
                              aria-label={`Open ${name}`}
                            >
                              <ExternalLink className="size-3" />
                            </a>
                          ) : null}
                        </div>
                        <p className="max-w-56 truncate font-mono text-xs text-muted-foreground">
                          {client.clientId}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {client.isCimd ? (
                            <Badge variant="info" appearance="light" size="xs">
                              CIMD
                            </Badge>
                          ) : (
                            <Badge
                              variant="secondary"
                              appearance="light"
                              size="xs"
                            >
                              Dynamic
                            </Badge>
                          )}
                          {client.disabled ? (
                            <Badge
                              variant="destructive"
                              appearance="light"
                              size="xs"
                            >
                              Disabled
                            </Badge>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {client.consent ? (
                      <Badge variant="success" appearance="light" size="sm">
                        <ShieldCheck className="size-3" />
                        Authorized
                      </Badge>
                    ) : (
                      <Badge variant="outline" size="sm">
                        <ShieldQuestion className="size-3" />
                        Not authorized
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {visibleScopes.map((scope) => (
                        <Badge key={scope} variant="outline" size="xs">
                          {scope}
                        </Badge>
                      ))}
                      {hiddenScopeCount > 0 ? (
                        <Badge variant="outline" size="xs">
                          +{hiddenScopeCount}
                        </Badge>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      {client.lastUsedAt
                        ? format(client.lastUsedAt, "dd MMM yyyy, HH:mm")
                        : "Never"}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Registered{" "}
                      {client.createdAt
                        ? format(client.createdAt, "dd MMM yyyy")
                        : "unknown"}
                    </p>
                  </TableCell>
                  <TableCell className="pr-4 text-right sm:pr-0">
                    {client.consent ? (
                      <RevokeAccessDialog
                        clientId={client.clientId}
                        clientName={name}
                      />
                    ) : (
                      <Button variant="ghost" size="xs" disabled>
                        <Plus className="size-3" />
                        No consent
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

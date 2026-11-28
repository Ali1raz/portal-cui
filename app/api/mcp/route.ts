import * as z from "zod";

import { auth } from "@/lib/auth";
import { env } from "@/lib/env";
import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";

import { resolveMcpContext } from "@/lib/mcp/context";
import type { McpAccessTokenClaims } from "@/lib/mcp/context";
import {
  createAnnouncement,
  deleteAnnouncement,
  getAnnouncement,
  listAnnouncements,
  updateAnnouncement,
} from "@/lib/mcp/tools/announcements";

const resource = `${env.NEXT_PUBLIC_BETTER_AUTH_URL}/api/mcp`;

type McpExtra = {
  authInfo?: {
    extra?: { claims?: McpAccessTokenClaims };
  };
};

const mcpServerHandler = createMcpHandler(
  () => {
    const server = new McpServer({
      name: "cui-portal-mcp-server",
      version: "1.0.0",
    });

    server.registerTool(
      "announcements_list",
      { description: "List announcements visible to the caller" },
      async (_args: unknown, extra: unknown) => {
        const claims =
          (extra as McpExtra)?.authInfo?.extra?.claims ?? ({} as McpAccessTokenClaims);
        const ctx = await resolveMcpContext(claims);
        const data = await listAnnouncements(ctx);
        return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
      },
    );

    server.registerTool(
      "announcements_get",
      {
        description: "Get an announcement by id",
        inputSchema: z.object({ id: z.string() }),
      },
      async (args: Record<string, unknown>, extra: unknown) => {
        const claims =
          (extra as McpExtra)?.authInfo?.extra?.claims ?? ({} as McpAccessTokenClaims);
        const ctx = await resolveMcpContext(claims);
        const data = await getAnnouncement(ctx, String(args.id));
        return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
      },
    );

    server.registerTool(
      "announcements_create",
      {
        description: "Create an announcement",
        inputSchema: z.object({
          title: z.string(),
          content: z.string(),
          type: z.string(),
          status: z.string().optional(),
          isPinned: z.boolean().optional(),
          targetDepartment: z.string().nullable().optional(),
        }),
      },
      async (input: Record<string, unknown>, extra: unknown) => {
        const claims =
          (extra as McpExtra)?.authInfo?.extra?.claims ?? ({} as McpAccessTokenClaims);
        const ctx = await resolveMcpContext(claims);
        const data = await createAnnouncement(ctx, input);
        return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
      },
    );

    server.registerTool(
      "announcements_update",
      {
        description: "Update an announcement",
        inputSchema: z.object({
          id: z.string(),
          title: z.string().optional(),
          content: z.string().optional(),
          type: z.string().optional(),
          status: z.string().optional(),
          isPinned: z.boolean().optional(),
          targetDepartment: z.string().nullable().optional(),
        }),
      },
      async (args: Record<string, unknown>, extra: unknown) => {
        const { id, ...rest } = args;
        const claims =
          (extra as McpExtra)?.authInfo?.extra?.claims ?? ({} as McpAccessTokenClaims);
        const ctx = await resolveMcpContext(claims);
        const data = await updateAnnouncement(ctx, String(id), rest);
        return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
      },
    );

    server.registerTool(
      "announcements_delete",
      {
        description: "Delete an announcement",
        inputSchema: z.object({ id: z.string() }),
      },
      async (args: Record<string, unknown>, extra: unknown) => {
        const claims =
          (extra as McpExtra)?.authInfo?.extra?.claims ?? ({} as McpAccessTokenClaims);
        const ctx = await resolveMcpContext(claims);
        const data = await deleteAnnouncement(ctx, String(args.id));
        return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
      },
    );

    return server;
  },
  {
    legacy: "reject",
  },
);

const POST = requireMcpAuth(
  auth,
  async (request: Request, accessTokenClaims: McpAccessTokenClaims) => {
    const scopes = Array.isArray(accessTokenClaims.scope)
      ? accessTokenClaims.scope
      : typeof accessTokenClaims.scope === "string"
        ? accessTokenClaims.scope.split(" ").filter(Boolean)
        : [];

    const authInfo = {
      token: "",
      clientId: String(accessTokenClaims.azp ?? accessTokenClaims.client_id ?? ""),
      scopes,
      extra: { claims: accessTokenClaims },
    };

    return mcpServerHandler.fetch(request, { authInfo });
  },
  {
    resource,
  },
);

export { POST };
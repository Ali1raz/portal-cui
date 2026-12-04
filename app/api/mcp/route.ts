import * as z from "zod";

import { env } from "@/lib/env";
import { createMcpProtectedRequestHandler } from "@better-auth/mcp";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";

import {
  AnnouncementStatus,
  AnnouncementType,
  Department,
} from "@/lib/generated/prisma/enums";
import { MCP_RESOURCE } from "@/lib/mcp/config";
import { ADMIN_ROLE, resolveMcpContext } from "@/lib/mcp/context";
import type { McpAccessTokenClaims } from "@/lib/mcp/context";
import {
  createAnnouncement,
  getAnnouncement,
  listAnnouncements,
  type AnnouncementInput,
} from "@/lib/mcp/tools/announcements";

type McpToolContext = {
  http?: {
    authInfo?: {
      extra?: { claims?: McpAccessTokenClaims };
    };
  };
};

function claimsFrom(ctx: unknown): McpAccessTokenClaims {
  return (
    (ctx as McpToolContext)?.http?.authInfo?.extra?.claims ??
    ({} as McpAccessTokenClaims)
  );
}

const mcpServerHandler = createMcpHandler(
  () => {
    const server = new McpServer({
      name: "cui-portal-mcp-server",
      version: "1.0.0",
    });

    server.registerTool(
      "announcements_list",
      { description: "List announcements you authored" },
      async (ctx: unknown) => {
        const claims = claimsFrom(ctx);
        const mcpContext = await resolveMcpContext(claims);
        const data = await listAnnouncements(mcpContext);
        return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
      },
    );

    server.registerTool(
      "announcements_get",
      {
        description: "Get one of your announcements by id",
        inputSchema: z.object({ id: z.string() }),
      },
      async (args: Record<string, unknown>, ctx: unknown) => {
        const claims = claimsFrom(ctx);
        const mcpContext = await resolveMcpContext(claims);
        const data = await getAnnouncement(mcpContext, String(args.id));
        return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
      },
    );

    server.registerTool(
      "announcements_create",
      {
        description:
          "Create an announcement as the signed-in admin. A note that it was created using MCP is appended to the content. Status SCHEDULED requires scheduledFor, which must be within the next 2 days.",
        inputSchema: z.object({
          title: z.string().min(3),
          content: z.string().min(20),
          type: z.enum(AnnouncementType),
          status: z.enum(AnnouncementStatus).optional(),
          scheduledFor: z
            .string()
            .nullable()
            .optional()
            .describe(
              "ISO 8601 datetime, required when status is SCHEDULED and at most 2 days ahead"
            ),
          isPinned: z.boolean().optional(),
          imageKey: z.string().optional(),
          targetDepartment: z.enum(Department).nullable().optional(),
        }),
      },
      async (input: Record<string, unknown>, ctx: unknown) => {
        const claims = claimsFrom(ctx);
        const mcpContext = await resolveMcpContext(claims);
        const data = await createAnnouncement(
          mcpContext,
          input as AnnouncementInput
        );
        return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
      },
    );

    return server;
  },
  {
    // Claude Desktop's mcp-remote bridge still speaks the 2025 handshake.
    // The stateless 2025 fallback serves it without adding session state.
    legacy: "stateless",
  },
);

const POST = createMcpProtectedRequestHandler(
  {
    issuer: `${env.NEXT_PUBLIC_BETTER_AUTH_URL}/api/auth`,
    audience: MCP_RESOURCE,
    jwksUrl: `${env.NEXT_PUBLIC_BETTER_AUTH_URL}/api/auth/jwks`,
  },
  async (request: Request, accessTokenClaims: McpAccessTokenClaims) => {
    let callerRole: string;
    try {
      callerRole = (await resolveMcpContext(accessTokenClaims)).role;
    } catch {
      return Response.json(
        { error: "Unauthorized" },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (callerRole !== ADMIN_ROLE) {
      return Response.json(
        { error: "Admin access required" },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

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
);

export { POST };

import { env } from "@/lib/env";
import { createMcpProtectedRequestHandler } from "@better-auth/mcp";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";

import { MCP_RESOURCE } from "@/lib/mcp/config";
import { ADMIN_ROLE, resolveMcpContext } from "@/lib/mcp/context";
import type { McpAccessTokenClaims } from "@/lib/mcp/context";
import { MCP_TOOLS } from "@/lib/mcp/tools/registry";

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

    for (const tool of MCP_TOOLS) {
      server.registerTool(
        tool.name,
        {
          title: tool.title,
          description: tool.description,
          inputSchema: tool.inputSchema,
        },
        async (input: unknown, ctx: unknown) => {
          const claims = claimsFrom(ctx);
          const mcpContext = await resolveMcpContext(claims);
          const data = await tool.execute(
            mcpContext,
            (input ?? {}) as Record<string, unknown>
          );
          return {
            content: [{ type: "text" as const, text: JSON.stringify(data) }],
          };
        }
      );
    }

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

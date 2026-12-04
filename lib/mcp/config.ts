import { env } from "@/lib/env";

export const MCP_RESOURCE = `${env.NEXT_PUBLIC_BETTER_AUTH_URL}/api/mcp`;

export const MCP_RESOURCE_SCOPES = ["mcp:read", "mcp:admin"];

export const MCP_SCOPES = [
  "openid",
  "profile",
  "offline_access",
  ...MCP_RESOURCE_SCOPES,
];

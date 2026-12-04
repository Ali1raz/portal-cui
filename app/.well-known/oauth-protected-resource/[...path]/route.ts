import { env } from "@/lib/env";
import { MCP_RESOURCE, MCP_RESOURCE_SCOPES } from "@/lib/mcp/config";
import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    resource: MCP_RESOURCE,
    authorization_servers: [`${env.NEXT_PUBLIC_BETTER_AUTH_URL}/api/auth`],
    bearer_methods_supported: ["header"],
    scopes_supported: MCP_RESOURCE_SCOPES,
  });
}

export async function HEAD() {
  return new Response(null, { status: 200 });
}

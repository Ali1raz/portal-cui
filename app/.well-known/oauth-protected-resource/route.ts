import { env } from "@/lib/env";
import { NextResponse } from "next/server";

export async function GET() {
  const resource = `${env.NEXT_PUBLIC_BETTER_AUTH_URL}/api/mcp`;
  return NextResponse.json({
    resource,
    authorization_servers: [`${env.NEXT_PUBLIC_BETTER_AUTH_URL}/api/auth`],
    bearer_methods_supported: ["header"],
    scopes_supported: ["mcp:read", "mcp:admin"],
  });
}

export async function HEAD() {
  return new Response(null, { status: 200 });
}
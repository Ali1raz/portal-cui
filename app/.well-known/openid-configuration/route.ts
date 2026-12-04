import { auth } from "@/lib/auth";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const authUrl = new URL(
    "/api/auth/.well-known/openid-configuration",
    request.url,
  );
  const authRequest = new Request(authUrl, { headers: request.headers });
  return auth.handler(authRequest);
}

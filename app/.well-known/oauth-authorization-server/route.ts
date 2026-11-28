import { env } from "@/lib/env";
import { NextResponse } from "next/server";

export async function GET() {
  const res = await fetch(
    `${env.NEXT_PUBLIC_BETTER_AUTH_URL}/api/auth/.well-known/oauth-authorization-server`,
  );
  const data = await res.json();
  return NextResponse.json(data);
}
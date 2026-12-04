import prisma from "@/lib/prisma";

export const ADMIN_ROLE = "ADMIN";

export interface McpAccessTokenClaims {
  sub?: string;
  scope?: string | string[];
  [key: string]: unknown;
}

export interface McpContext {
  userId: string;
  role: string;
  scopes: string[];
  session: {
    user: {
      id: string;
      role: string;
    };
  };
}

export async function resolveMcpContext(
  claims: McpAccessTokenClaims,
): Promise<McpContext> {
  const userId = claims.sub;
  if (!userId) throw new Error("Missing subject in access token");
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });

  if (!user) {
    throw new Error("User not found for access token subject");
  }

  const scopes = Array.isArray(claims.scope)
    ? claims.scope
    : typeof claims.scope === "string"
      ? claims.scope.split(" ").filter(Boolean)
      : [];

  return {
    userId: user.id,
    role: user.role,
    scopes,
    session: {
      user: {
        id: user.id,
        role: user.role,
      },
    },
  };
}
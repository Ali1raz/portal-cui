"use server";

import { requireSession } from "@/app/data/session/require-session";
import { Role } from "@/lib/generated/prisma/enums";
import prisma from "@/lib/prisma";

export type RevokeMcpClientResult =
  | { status: "success"; message: string }
  | { status: "error"; message: string };

/// Removes the signed-in admin's consent and tokens for a single MCP client.
/// Access tokens that were already issued keep working until they expire.
export async function revokeMcpClientAccess(
  clientId: string
): Promise<RevokeMcpClientResult> {
  try {
    const session = await requireSession();

    if (session.user.role !== Role.ADMIN) {
      return { status: "error", message: "Admin access required." };
    }

    if (!clientId) {
      return { status: "error", message: "Missing client id." };
    }

    const result = await prisma.$transaction(async (tx) => {
      const accessTokens = await tx.oauthAccessToken.deleteMany({
        where: { clientId, userId: session.user.id },
      });
      const refreshTokens = await tx.oauthRefreshToken.deleteMany({
        where: { clientId, userId: session.user.id },
      });
      const consents = await tx.oauthConsent.deleteMany({
        where: { clientId, userId: session.user.id },
      });

      return {
        accessTokens: accessTokens.count,
        refreshTokens: refreshTokens.count,
        consents: consents.count,
      };
    });

    if (
      result.accessTokens === 0 &&
      result.refreshTokens === 0 &&
      result.consents === 0
    ) {
      return {
        status: "error",
        message: "No authorization found for this client.",
      };
    }

    return {
      status: "success",
      message:
        "Access revoked. Already-issued access tokens stop working when they expire.",
    };
  } catch {
    return {
      status: "error",
      message: "Could not revoke access. Please try again.",
    };
  }
}

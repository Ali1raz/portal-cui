import "server-only";

import { redirect } from "next/navigation";

import { MCP_RESOURCE } from "@/lib/mcp/config";
import { Role } from "@/lib/generated/prisma/enums";
import prisma from "@/lib/prisma";
import { requireSession } from "../session/require-session";

/// Lists every OAuth client registered against the MCP resource together with
/// the signed-in admin's consent, token and activity details.
export async function adminGetMcpClients() {
  const session = await requireSession();

  if (session.user.role !== Role.ADMIN) {
    return redirect("/unauthorized");
  }

  const userId = session.user.id;

  const clients = await prisma.oauthClient.findMany({
    where: {
      OR: [
        { oauthclientresources: { some: { resourceId: MCP_RESOURCE } } },
        { oauthconsents: { some: { userId } } },
        { oauthaccesstokens: { some: { userId } } },
      ],
    },
    orderBy: [{ createdAt: "desc" }, { clientId: "asc" }],
    select: {
      id: true,
      clientId: true,
      name: true,
      uri: true,
      icon: true,
      scopes: true,
      redirectUris: true,
      applicationType: true,
      disabled: true,
      createdAt: true,
      oauthconsents: {
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          scopes: true,
          resources: true,
          createdAt: true,
          updatedAt: true,
        },
      },
      oauthaccesstokens: {
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { createdAt: true, expiresAt: true },
      },
      oauthrefreshtokens: {
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { createdAt: true, expiresAt: true, revoked: true },
      },
      _count: {
        select: {
          oauthconsents: { where: { userId } },
          oauthaccesstokens: { where: { userId } },
          oauthrefreshtokens: { where: { userId } },
        },
      },
    },
  });

  return clients.map((client) => {
    const consent = client.oauthconsents[0] ?? null;
    const lastUsedCandidates = [
      client.oauthaccesstokens[0]?.createdAt,
      client.oauthrefreshtokens[0]?.createdAt,
      consent?.updatedAt,
    ].filter((value): value is Date => value instanceof Date);

    return {
      id: client.id,
      clientId: client.clientId,
      name: client.name ?? null,
      uri: client.uri ?? null,
      icon: client.icon ?? null,
      registeredScopes: client.scopes,
      redirectUris: client.redirectUris,
      applicationType: client.applicationType ?? null,
      disabled: client.disabled ?? false,
      createdAt: client.createdAt ?? null,
      isCimd: client.clientId.startsWith("https://"),
      consent: consent
        ? {
            id: consent.id,
            scopes: consent.scopes,
            resources: consent.resources,
            createdAt: consent.createdAt,
            updatedAt: consent.updatedAt,
          }
        : null,
      lastUsedAt:
        lastUsedCandidates.length > 0
          ? new Date(
              Math.max(...lastUsedCandidates.map((value) => value.getTime()))
            )
          : null,
      tokenCount:
        client._count.oauthaccesstokens +
        client._count.oauthrefreshtokens,
    };
  });
}

export type AdminMcpClientRow = Awaited<
  ReturnType<typeof adminGetMcpClients>
>[number];

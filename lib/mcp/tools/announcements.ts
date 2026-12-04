import { createInsufficientScopeError } from "better-auth/oauth2";

import { adminAnnouncementSchema } from "@/app/(admin)/admin/announcements/schema";
import { AnnouncementStatus } from "@/lib/generated/prisma/enums";
import { inngest } from "@/lib/inngest/client";
import prisma from "@/lib/prisma";
import { ADMIN_ROLE, type McpContext } from "../context";

export const MCP_CREATED_NOTICE = "This announcement was created using MCP.";

export type AnnouncementInput = {
  title?: string;
  content?: string;
  type?: string;
  status?: string;
  scheduledFor?: string | Date | null;
  isPinned?: boolean;
  imageKey?: string;
  targetDepartment?: string | null;
};

function requireScope(ctx: McpContext, scope: string): void {
  if (!ctx.scopes.includes(scope)) {
    throw createInsufficientScopeError([scope]);
  }
}

function requireReadScope(ctx: McpContext): void {
  if (!ctx.scopes.includes("mcp:read") && !ctx.scopes.includes("mcp:admin")) {
    throw createInsufficientScopeError(["mcp:read"]);
  }
}

function requireAdmin(ctx: McpContext): void {
  if (ctx.role !== ADMIN_ROLE) {
    throw new Error("Admin access required.");
  }
}

function parseAnnouncementInput(input: AnnouncementInput) {
  const scheduledFor =
    input.scheduledFor === undefined ||
    input.scheduledFor === null ||
    input.scheduledFor === ""
      ? null
      : input.scheduledFor instanceof Date
        ? input.scheduledFor
        : new Date(input.scheduledFor);

  const validated = adminAnnouncementSchema.safeParse({
    title: input.title,
    content: input.content,
    type: input.type,
    status: input.status ?? AnnouncementStatus.DRAFT,
    scheduledFor,
    isPinned: input.isPinned ?? false,
    imageKey: input.imageKey,
    targetDepartment: input.targetDepartment ?? null,
  });

  if (!validated.success) {
    throw new Error(
      `Invalid announcement: ${validated.error.issues[0]?.message ?? "unknown error"}`
    );
  }

  return validated.data;
}

export async function listAnnouncements(ctx: McpContext) {
  requireReadScope(ctx);
  requireAdmin(ctx);

  return prisma.announcement.findMany({
    where: { authorId: ctx.userId },
    orderBy: [{ createdAt: "desc" }],
  });
}

export async function getAnnouncement(ctx: McpContext, id: string) {
  requireReadScope(ctx);
  requireAdmin(ctx);

  return prisma.announcement.findFirst({
    where: { id, authorId: ctx.userId },
  });
}

export async function createAnnouncement(
  ctx: McpContext,
  input: AnnouncementInput
) {
  requireScope(ctx, "mcp:admin");
  requireAdmin(ctx);

  const data = parseAnnouncementInput(input ?? {});

  const scheduledFor = data.scheduledFor ? new Date(data.scheduledFor) : null;

  if (data.status === AnnouncementStatus.SCHEDULED && !scheduledFor) {
    throw new Error("Pick a publish date for a scheduled announcement.");
  }

  if (scheduledFor && scheduledFor < new Date()) {
    throw new Error("Scheduled time must be in the future.");
  }

  if (scheduledFor) {
    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + 2);
    if (scheduledFor > maxDate) {
      throw new Error(
        "Announcements can only be scheduled up to 2 days from now."
      );
    }
  }

  const announcement = await prisma.announcement.create({
    data: {
      title: data.title.trim(),
      content: `${data.content.trim()}\n\n${MCP_CREATED_NOTICE}`,
      type: data.type,
      status: scheduledFor
        ? AnnouncementStatus.SCHEDULED
        : data.status || AnnouncementStatus.DRAFT,
      imageKey: data.imageKey?.trim() || null,
      isPinned: data.isPinned ?? false,
      scheduledFor,
      targetDepartment: data.targetDepartment || null,
      authorId: ctx.userId,
      publishedAt:
        data.status === AnnouncementStatus.PUBLISHED && !scheduledFor
          ? new Date()
          : null,
    },
  });

  if (scheduledFor) {
    await inngest.send({
      name: "announcement/scheduled",
      data: {
        announcementId: announcement.id,
        scheduleDate: scheduledFor.toISOString(),
      },
    });

    return {
      status: "success",
      message: `Announcement scheduled for ${scheduledFor.toLocaleString()}`,
      announcement,
    };
  }

  return {
    status: "success",
    message:
      data.status === AnnouncementStatus.PUBLISHED
        ? "Announcement published successfully."
        : "Announcement created as draft.",
    announcement,
  };
}

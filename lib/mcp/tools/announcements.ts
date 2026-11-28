import { createInsufficientScopeError } from "better-auth/oauth2";

import prisma from "@/lib/prisma";
import type { McpContext } from "../context";

export type AnnouncementInput = {
  title?: string;
  content?: string;
  type?: string;
  status?: string;
  isPinned?: boolean;
  targetDepartment?: string | null;
};

function hasScope(ctx: McpContext, scope: string): boolean {
  return ctx.scopes.includes(scope);
}

function requireScope(ctx: McpContext, scope: string): void {
  if (!hasScope(ctx, scope)) {
    throw createInsufficientScopeError([scope]);
  }
}

const STUDENT_ROLES = new Set(["STUDENT"]);

export async function listAnnouncements(ctx: McpContext) {
  requireScope(ctx, "mcp:read");

  if (STUDENT_ROLES.has(ctx.role)) {
    const student = await prisma.student.findUnique({
      where: { userId: ctx.userId },
      select: { department: true, program: true, registrationNo: true },
    });
    if (!student) return [];

    const yearMatch = student.registrationNo.match(/\d{2}/);
    const studentYear = yearMatch ? 2000 + parseInt(yearMatch[0]) : null;

    return prisma.announcement.findMany({
      where: {
        status: "PUBLISHED",
        OR: [
          { targetDepartment: student.department },
          { targetDepartment: null },
        ],
        AND: [
          { OR: [{ targetProgram: null }, { targetProgram: student.program }] },
          ...(studentYear
            ? [{ OR: [{ targetYear: null }, { targetYear: studentYear }] }]
            : []),
        ],
      },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    });
  }

  return prisma.announcement.findMany({
    orderBy: [{ createdAt: "desc" }],
  });
}

export async function getAnnouncement(ctx: McpContext, id: string) {
  requireScope(ctx, "mcp:read");

  if (STUDENT_ROLES.has(ctx.role)) {
    const student = await prisma.student.findUnique({
      where: { userId: ctx.userId },
      select: { department: true, program: true, registrationNo: true },
    });
    if (!student) return null;

    const yearMatch = student.registrationNo.match(/\d{2}/);
    const studentYear = yearMatch ? 2000 + parseInt(yearMatch[0]) : null;

    return prisma.announcement.findFirst({
      where: {
        id,
        status: "PUBLISHED",
        OR: [
          { targetDepartment: student.department },
          { targetDepartment: null },
        ],
        AND: [
          { OR: [{ targetProgram: null }, { targetProgram: student.program }] },
          ...(studentYear
            ? [{ OR: [{ targetYear: null }, { targetYear: studentYear }] }]
            : []),
        ],
      },
    });
  }

  return prisma.announcement.findUnique({ where: { id } });
}

export async function createAnnouncement(ctx: McpContext, input: AnnouncementInput) {
  requireScope(ctx, "mcp:admin");

  const data = (input ?? {}) as AnnouncementInput;

  return prisma.announcement.create({
    data: {
      title: String(data.title).trim(),
      content: String(data.content).trim(),
      type: data.type as never,
      status: (data.status as never) ?? "DRAFT",
      isPinned: (data.isPinned as boolean) ?? false,
      targetDepartment: (data.targetDepartment as never) ?? null,
      authorId: ctx.userId,
    },
  });
}

export async function updateAnnouncement(ctx: McpContext, id: string, input: AnnouncementInput) {
  requireScope(ctx, "mcp:admin");

  const existing = await prisma.announcement.findUnique({
    where: { id },
    select: { id: true, authorId: true },
  });

  if (!existing) throw new Error("Announcement not found.");
  if (existing.authorId !== ctx.userId) {
    throw new Error("You can only update announcements you created.");
  }

  const data = (input ?? {}) as AnnouncementInput;

  return prisma.announcement.update({
    where: { id },
    data: {
      title: data.title ? String(data.title).trim() : undefined,
      content: data.content ? String(data.content).trim() : undefined,
      type: data.type as never,
      status: data.status as never,
      isPinned: data.isPinned as boolean | undefined,
      targetDepartment: data.targetDepartment as never,
    },
  });
}

export async function deleteAnnouncement(ctx: McpContext, id: string) {
  requireScope(ctx, "mcp:admin");

  const existing = await prisma.announcement.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) throw new Error("Announcement not found.");

  await prisma.announcement.delete({ where: { id } });
  return { success: true };
}

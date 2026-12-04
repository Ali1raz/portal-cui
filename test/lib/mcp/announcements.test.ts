import { beforeEach, describe, expect, it, vi } from "vitest";

import { prismaMock } from "@/test/__mocks__/prisma";

vi.mock("@/lib/prisma", () => ({
  __esModule: true,
  default: prismaMock,
}));

const { inngestSend } = vi.hoisted(() => ({ inngestSend: vi.fn() }));

vi.mock("@/lib/inngest/client", () => ({
  inngest: { send: inngestSend },
}));

import {
  createAnnouncement,
  getAnnouncement,
  listAnnouncements,
  MCP_CREATED_NOTICE,
} from "@/lib/mcp/tools/announcements";

const adminContext = {
  userId: "u1",
  role: "ADMIN",
  scopes: ["mcp:read", "mcp:admin"],
  session: { user: { id: "u1", role: "ADMIN" } },
};

describe("listAnnouncements", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns only announcements authored by the caller", async () => {
    prismaMock.announcement.findMany.mockResolvedValue([{ id: "a1" }] as never);

    const result = await listAnnouncements(adminContext);

    expect(result).toEqual([{ id: "a1" }]);
    expect(prismaMock.announcement.findMany).toHaveBeenCalledWith({
      where: { authorId: "u1" },
      orderBy: [{ createdAt: "desc" }],
    });
  });

  it("rejects non-admin roles", async () => {
    await expect(
      listAnnouncements({
        userId: "u1",
        role: "STUDENT",
        scopes: ["mcp:read"],
        session: { user: { id: "u1", role: "STUDENT" } },
      })
    ).rejects.toThrow();

    expect(prismaMock.announcement.findMany).not.toHaveBeenCalled();
  });
});

describe("getAnnouncement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("scopes the lookup to the caller", async () => {
    prismaMock.announcement.findFirst.mockResolvedValue({ id: "a1" } as never);

    await getAnnouncement(adminContext, "a1");

    expect(prismaMock.announcement.findFirst).toHaveBeenCalledWith({
      where: { id: "a1", authorId: "u1" },
    });
  });
});

describe("createAnnouncement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("appends the MCP notice and creates a draft", async () => {
    prismaMock.announcement.create.mockResolvedValue({ id: "a1" } as never);

    const result = await createAnnouncement(adminContext, {
      title: "Exam update",
      content: "Final exams start next week, check the portal.",
      type: "ACADEMIC",
    });

    const createArgs = prismaMock.announcement.create.mock.calls[0][0];
    expect(createArgs.data.content).toBe(
      `Final exams start next week, check the portal.\n\n${MCP_CREATED_NOTICE}`
    );
    expect(createArgs.data.status).toBe("DRAFT");
    expect(createArgs.data.authorId).toBe("u1");
    expect(inngestSend).not.toHaveBeenCalled();
    expect(result).toMatchObject({ status: "success" });
  });

  it("schedules and notifies Inngest when scheduledFor is set", async () => {
    prismaMock.announcement.create.mockResolvedValue({ id: "a2" } as never);
    const scheduledFor = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    await createAnnouncement(adminContext, {
      title: "Exam update",
      content: "Final exams start next week, check the portal.",
      type: "ACADEMIC",
      status: "SCHEDULED",
      scheduledFor,
    });

    expect(prismaMock.announcement.create.mock.calls[0][0].data.status).toBe(
      "SCHEDULED"
    );
    expect(inngestSend).toHaveBeenCalledWith({
      name: "announcement/scheduled",
      data: {
        announcementId: "a2",
        scheduleDate: new Date(scheduledFor).toISOString(),
      },
    });
  });

  it("rejects a scheduled announcement without a date", async () => {
    await expect(
      createAnnouncement(adminContext, {
        title: "Exam update",
        content: "Final exams start next week, check the portal.",
        type: "ACADEMIC",
        status: "SCHEDULED",
      })
    ).rejects.toThrow(/publish date/i);

    expect(prismaMock.announcement.create).not.toHaveBeenCalled();
  });
});

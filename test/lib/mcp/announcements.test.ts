import { beforeEach, describe, expect, it, vi } from "vitest";

import { prismaMock } from "@/test/__mocks__/prisma";

vi.mock("@/lib/prisma", () => ({
  __esModule: true,
  default: prismaMock,
}));

import { listAnnouncements } from "@/lib/mcp/tools/announcements";

describe("listAnnouncements", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns published announcements for a student context", async () => {
    prismaMock.student.findUnique.mockResolvedValue({
      department: "CS",
      program: "B",
      registrationNo: "FA22-BSE-001",
    } as never);
    prismaMock.announcement.findMany.mockResolvedValue([{ id: "a1" }] as never);

    const result = await listAnnouncements({
      userId: "u1",
      role: "STUDENT",
      scopes: ["mcp:read"],
      session: { user: { id: "u1", role: "STUDENT" } },
    } as never);

    expect(result).toEqual([{ id: "a1" }]);
  });
});
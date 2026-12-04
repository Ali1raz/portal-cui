import * as z from "zod";

import {
  AnnouncementStatus,
  AnnouncementType,
  Department,
} from "@/lib/generated/prisma/enums";
import type { McpContext } from "../context";
import {
  createAnnouncement,
  getAnnouncement,
  listAnnouncements,
  type AnnouncementInput,
} from "./announcements";

const announcementsCreateInputSchema = z.object({
  title: z.string().min(3),
  content: z.string().min(20),
  type: z.enum(AnnouncementType),
  status: z.enum(AnnouncementStatus).optional(),
  scheduledFor: z
    .string()
    .nullable()
    .optional()
    .describe(
      "ISO 8601 datetime, required when status is SCHEDULED and at most 2 days ahead"
    ),
  isPinned: z.boolean().optional(),
  imageKey: z.string().optional(),
  targetDepartment: z.enum(Department).nullable().optional(),
});

export type McpTool = {
  name: string;
  title: string;
  description: string;
  requiredScopes: string[];
  inputSchema: z.ZodObject<z.ZodRawShape>;
  execute: (
    ctx: McpContext,
    input: Record<string, unknown>
  ) => Promise<unknown>;
};

export const MCP_TOOLS: McpTool[] = [
  {
    name: "announcements_list",
    title: "List announcements",
    description: "List announcements you authored.",
    requiredScopes: ["mcp:read"],
    inputSchema: z.object({}),
    execute: (ctx) => listAnnouncements(ctx),
  },
  {
    name: "announcements_get",
    title: "Get announcement",
    description: "Get one of your announcements by id.",
    requiredScopes: ["mcp:read"],
    inputSchema: z.object({ id: z.string() }),
    execute: (ctx, input) => getAnnouncement(ctx, String(input.id)),
  },
  {
    name: "announcements_create",
    title: "Create announcement",
    description:
      "(Admin-only)A note that it was created using MCP is appended to the content.",
    requiredScopes: ["mcp:admin"],
    inputSchema: announcementsCreateInputSchema,
    execute: (ctx, input) =>
      createAnnouncement(ctx, input as AnnouncementInput),
  },
];

export type McpToolCatalogEntry = {
  name: string;
  title: string;
  description: string;
  requiredScopes: string[];
  propertyNames: string[];
  inputSchemaJson: string;
};

export function getMcpToolCatalog(): McpToolCatalogEntry[] {
  return MCP_TOOLS.map((tool) => {
    const jsonSchema = z.toJSONSchema(tool.inputSchema);
    const schemaProperties = jsonSchema.properties;
    const propertyNames =
      schemaProperties && typeof schemaProperties === "object"
        ? Object.keys(schemaProperties)
        : [];

    return {
      name: tool.name,
      title: tool.title,
      description: tool.description,
      requiredScopes: tool.requiredScopes,
      propertyNames,
      inputSchemaJson: JSON.stringify(jsonSchema, null, 2),
    };
  });
}

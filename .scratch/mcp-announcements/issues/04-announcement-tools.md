# 04: Announcement MCP tools

**What to build:** Implement `lib/mcp/tools/announcements.ts` exposing `listAnnouncements`, `getAnnouncement`, `createAnnouncement`, `updateAnnouncement`, `deleteAnnouncement` that delegate to existing server actions/data functions and normalize responses. Register them on the MCP server in `app/api/mcp/route.ts`. Enforce role visibility (students see published+targeted; admins see all), author ownership on update/delete, and permission checks. Throw `createInsufficientScopeError` for admin-only tools when scope missing.

**Blocked by:** 03-mcp-route-skeleton.

**Status:** ready-for-agent

- [ ] `announcements_list`, `announcements_get` work for students (mcp:read)
- [ ] `announcements_create/update/delete` work for admins (mcp:admin)
- [ ] Arcjet rate limits reused via underlying actions
- [ ] Non-author cannot update/delete (matches web rule)
- [ ] Insufficient scope returns 403 challenge
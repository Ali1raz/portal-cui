# 05: Tests for MCP announcement tools and route

**What to build:** Add Vitest tests for `lib/mcp/tools/announcements.ts` (mocked Prisma/auth/permission, external behavior) and the MCP route (401 no token, 403 wrong scope, successful dispatch). Follow prior art in `test/integration/admin/admin-route-guard.test.ts` and `test/app/data/user/user-get-applications.test.ts`.

**Blocked by:** 04-announcement-tools.

**Status:** ready-for-agent

- [ ] Tool tests cover role visibility and ownership rules
- [ ] Route tests cover 401/403/success
- [ ] `pnpm test` passes for new tests
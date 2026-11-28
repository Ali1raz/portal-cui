# 01: Add MCP auth plugins and OAuth schema

**What to build:** Configure Better Auth to act as an OAuth authorization server for MCP clients. Add the JWT, MCP, and CIMD plugins to `lib/auth.ts`, set `disabledPaths: ["/token"]`, configure scopes (`openid`, `profile`, `offline_access`, `mcp:read`, `mcp:admin`) and `resource` identifier, then run the Prisma migration to add OAuth tables. No MCP route or tools yet.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] `jwt({ disableSettingJwtHeader: true })` added
- [ ] `mcp({ loginPage, consentPage, resource, scopes })` added
- [ ] `cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" })` added
- [ ] `disabledPaths: ["/token"]` set
- [ ] No separate `oauthProvider()` registered
- [ ] OAuth schema migrated (`oauthClient`, `oauthAccessToken`, etc.)
- [ ] `pnpm build` passes
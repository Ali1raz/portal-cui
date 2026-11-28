# 03: Stateless MCP route + context resolver

**What to build:** Create `app/api/mcp/route.ts` that builds a fresh `McpServer` per request via `createMcpHandler` with `legacy: "reject"`, wraps its fetch with `requireMcpAuth(auth, handler, { resource })`, and exports only `POST`. Add `lib/mcp/context.ts` resolving verified access-token claims into `{ userId, role }` (Prisma lookup) and a session-like object. No tools registered yet.

**Blocked by:** 01-auth-schema-mcp.

**Status:** ready-for-agent

- [ ] Route returns 401 with WWW-Authenticate when no token
- [ ] Valid token reaches handler
- [ ] `legacy` protocol rejected (GET/DELETE → 405)
- [ ] Context resolver returns user role from DB
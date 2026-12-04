# PRD: MCP Support for COMSATS Portal (Announcements)

## Problem Statement

The COMSATS portal exposes announcements only through its web UI and server actions. There is no programmatic, agent-accessible surface, so an MCP client (e.g. Claude Desktop, Cursor) cannot act on behalf of an authenticated user to read or manage announcements. Admins who want to use AI assistants to draft, publish, or triage announcements have no secure, scoped way to do so.

We want to turn the existing Better Auth server into an OAuth authorization server for MCP clients, and expose a stateless MCP server route whose tools wrap the existing announcement domain logic, reusing the app's auth, permissions, and data layer rather than duplicating it.

## Solution

Add Better Auth's `mcp()` plugin (built on the OAuth 2.1 provider) plus the JWT plugin, CIMD, and a stateless MCP route at `app/api/mcp/route.ts` using `@modelcontextprotocol/server` v2 and `requireMcpAuth`. The MCP server registers announcement tools that delegate to existing server actions / data functions, enforcing the same permission checks and Arcjet rate limits as the web UI. OAuth discovery, consent, and token issuance are handled by Better Auth; the route only verifies tokens and dispatches JSON-RPC tool calls.

Roles map to scopes: students get `mcp:read` (view announcements); admins/accountants/HODs get `mcp:admin` (create/update/read/delete announcements). Tools enforce role-based access by inspecting the verified access-token claims (`sub`) and the user's role from the DB.

## User Stories

1. As an admin, I want to create an announcement via an MCP client, so that I can draft and publish announcements without opening the portal.
2. As an admin, I want to update an existing announcement I authored, so that I can correct or reschedule content from an MCP client.
3. As an admin, I want to read a single announcement by id, so that I can inspect its current state before editing.
4. As an admin, I want to list announcements (optionally filtered by status/type), so that I can review what is published or scheduled.
5. As an admin, I want to delete an announcement, so that I can remove outdated content from an MCP client.
6. As an admin, I want MCP tool calls to be rate-limited like the web UI, so that abuse is prevented consistently.
7. As an MCP client, I want to discover the authorization server via protected resource metadata, so that I can start OAuth automatically.
8. As an MCP client, I want PKCE authorization code flow with resource-bound tokens, so that tokens are scoped to this MCP server.
9. As a user, I want consent to be required before an MCP client gets access, so that I control which apps can act on my behalf.
10. As a developer, I want the MCP route to be stateless (no session store), so that it scales horizontally.
11. As a developer, I want tool handlers to reuse existing server actions, so that business logic is not duplicated.
12. As a security reviewer, I want tokens verified against JWKS with audience/issuer/expiry checks, so that forged tokens are rejected.
13. As an admin, I want non-authors to be unable to update/delete my announcements (matching web rule), so that ownership is preserved.
14. As an MCP client, I want a clear 401 with WWW-Authenticate on unauthenticated calls, so that I can trigger the auth flow.
15. As an MCP client, I want a 403 insufficient_scope challenge when a token lacks a required scope, so that I can step up authorization.

## Implementation Decisions

### Auth configuration (`lib/auth.ts`)

- Add `jwt({ disableSettingJwtHeader: true })` plugin (required by MCP; provides signing key + `/jwks`).
- Add `mcp({ loginPage, consentPage, resource, scopes })` plugin. `resource` = the MCP server URL (e.g. `https://<host>/api/mcp` or loopback in dev). Scopes: `openid`, `profile`, `offline_access`, `mcp:read`, `mcp:admin`.
- Add `cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" })` using `@better-auth/cimd` with the Node transport.
- Set `disabledPaths: ["/token"]` on the betterAuth config (disable JWT `/token` route; MCP issues tokens via OAuth).
- Do NOT register a separate `oauthProvider()` plugin (mcp is the provider).
- Keep `nextCookies()`.

### Schema

- Run `pnpm dlx auth migrate` (or `auth generate`) to add OAuth tables: `oauthClient`, `oauthAccessToken`, `oauthRefreshToken`, `oauthConsent`, `oauthClientAssertion`, `oauthResource`, `oauthClientResource`. Uses existing Prisma adapter on PostgreSQL.

### MCP route (`app/api/mcp/route.ts`)

- Create a fresh `McpServer` per request via `createMcpHandler` from `@modelcontextprotocol/server`, with `legacy: "reject"`.
- Wrap the handler's `fetch` with `requireMcpAuth(auth, handler, { resource })`.
- Export only `POST` (framework returns 405 for GET/DELETE).
- Register tools:
  - `announcements_list` (scope `mcp:read`): returns announcements visible to the caller's role. Admin/accountant/HOD see all (optionally filtered by status/type/targetDepartment); students see published announcements targeted to them (reuse `studentGetAllAnnouncements`).
  - `announcements_get` (scope `mcp:read`): fetch by id; enforce visibility (students only published + targeted).
  - `announcements_create` (scope `mcp:admin`): delegates to `adminCreateAnnouncement` (or accountant/hod variants) with validated input; requires `announcements: create` permission.
  - `announcements_update` (scope `mcp:admin`): delegates to `adminUpdateAnnouncement`; enforces author ownership.
  - `announcements_delete` (scope `mcp:admin`): delegates to `adminDeleteAnnouncement`.
- Tool handlers receive verified access-token claims as the second arg; resolve `sub` to a user (and role) via Prisma; pass the user id into existing functions. Where existing functions take a session, construct a minimal session object or refactor to accept userId — prefer refactoring data functions to accept userId where cheap, else call Prisma directly behind a thin service module.
- For scope-gated tools, use `requiredScopes` on `requireMcpAuth` globally for read tools, and throw `createInsufficientScopeError` inside the handler for admin-only tools.

### Deep modules to extract

- `lib/mcp/tools/announcements.ts`: thin wrappers exposing `listAnnouncements(ctx)`, `getAnnouncement(ctx, id)`, `createAnnouncement(ctx, input)`, `updateAnnouncement(ctx, id, input)`, `deleteAnnouncement(ctx, id)` that call existing server actions and normalize responses. Testable in isolation with a mocked auth/permission context.
- `lib/mcp/context.ts`: resolve `AuthInfo`/claims into `{ userId, role }` and a session-like object; centralizes permission checks.

### Consent page

- Add a minimal consent page at `app/consent/page.tsx` (or reuse existing) that Better Auth's `consentPage` points to; shows client name/scopes and approve/deny. (May reuse an existing consent route if present; verify during implementation.)

### Dependencies

- Install `@better-auth/mcp`, `@better-auth/cimd`, `@modelcontextprotocol/server`, `zod` (zod already present).

### Security

- `resource` must match between `mcp()` and `requireMcpAuth`.
- Tokens are JWT access tokens; `requireMcpAuth` verifies locally against JWKS; no opaque tokens.
- DPoP replay protection uses the auth instance's DB adapter by default (multi-instance safe).
- Arcjet rate limits applied per tool where the underlying action already calls `protect` (reuse those paths).

## Testing Decisions

- Good tests assert external behavior (tool returns correct data / errors for given role + input), not implementation details. Use the existing Vitest setup (`vitest.config.ts`, `test/` directory, mocks in `test/__mocks__`).
- Test the deep modules `lib/mcp/tools/*` in isolation with mocked Prisma/auth/permission, mirroring existing tests like `test/app/data/...`.
- Test the MCP route handler for 401 (no token), 403 (wrong scope), and successful tool dispatch using a test token issued via the auth test helpers.
- Prior art: `test/integration/admin/admin-route-guard.test.ts`, `test/app/data/user/user-get-applications.test.ts`.
- Out of scope for tests: OAuth flow end-to-end (covered by Better Auth), UI consent page rendering.

## Out of Scope

- Leave requests, fee installments, complaints, and other modules' MCP tools (future).
- MCP resources/prompts (only tools in v1).
- Streaming/SSE subscriptions across instances.
- DCR fallback (CIMD is the recommended identity mechanism; DCR disabled).
- Mobile/CLI device authorization flow (optional; not in v1).
- Changes to existing web UI behavior.

## Further Notes

- "Don't change other files" means the PRD/implementation should add new files and only minimally edit `lib/auth.ts` (plugins/config) and `package.json` (deps) plus Prisma schema via migration. No refactoring of existing announcement code beyond thin adapters.
- Better Auth owns OAuth discovery, PKCE, resource binding, token issuance/refresh, consent, and protected-resource challenges; the official MCP SDK v2 owns the stateless protocol/transport. Configure servers with `legacy: "reject"` and pin client version negotiation to `2026-07-28`.
- Resource identifier must be an HTTPS URL with no query/fragment/credentials; HTTP allowed only on loopback for local dev. In dev, use `http://localhost:3000/api/mcp`.
- Verification: tokens must carry `aud` = resource URL; `requireMcpAuth` rejects opaque tokens. Conforming MCP clients send `resource` in authorization and token requests.

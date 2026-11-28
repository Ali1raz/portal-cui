# 02: Add consent page for MCP OAuth

**What to build:** Create a minimal consent page that Better Auth's `consentPage` points to, showing the requesting client name, requested scopes, and approve/deny actions. Reuse existing UI components (Card, Button). Wire the page path into the `mcp()` plugin config from ticket 01.

**Blocked by:** 01-auth-schema-mcp.

**Status:** ready-for-agent

- [ ] Consent route renders client name and scopes
- [ ] Approve issues authorization code; deny cancels
- [ ] Path matches `consentPage` in auth config

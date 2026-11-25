---
name: Optional services without guest access
description: Security and database boundaries when external integrations are not configured
---

**Rule:** Missing Clerk, Shopify, or xAI configuration may limit only the dependent features. Keep the public preview available, but do not create a guest identity or bypass authentication, roles, ownership checks, or the required PostgreSQL dependency.

**Why:** The user explicitly requested graceful behavior for missing external keys while keeping database and security checks intact.

**How to apply:** Fail closed for protected actions, show which integration is unavailable, and never turn an xAI error into a simulated success. Keep any local simulation explicitly selected and labeled.

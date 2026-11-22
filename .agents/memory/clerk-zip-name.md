---
name: Clerk setup after ZIP import
description: Managed Clerk provisioning can reject a project title inherited from an uploaded ZIP filename.
---

**Rule:** Before provisioning Replit-managed Clerk on a ZIP-imported project, ensure the Replit project title is a valid product name and does not include the uploaded archive filename.

**Why:** Clerk setup rejected this project's ZIP-derived title, so authentication keys could not be provisioned and real sign-in must remain closed.

**How to apply:** Rename the project from the title control in the Replit editor, then retry the managed Clerk setup. Do not replace real authentication with a local mock while waiting.

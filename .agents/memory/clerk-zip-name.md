---
name: Clerk setup after ZIP import
description: Managed Clerk provisioning can reject a project title inherited from an uploaded ZIP filename.
---

**Rule:** Before provisioning Replit-managed Clerk on a ZIP-imported project, ensure the Replit project title is a valid product name and does not include the uploaded archive filename.

**Why:** Clerk setup rejected this project's ZIP-derived title, so authentication keys could not be provisioned and real sign-in must remain closed.

**How to apply:** Rename the project from the title control in the Replit editor, then retry the managed Clerk setup. Do not replace real authentication with a local mock while waiting.

The provisioning service may briefly still receive the ZIP-derived name after the user reports a rename. A later attempt after the user confirmed the editor title succeeded. Treat the returned application name as evidence of delayed propagation; allow time before retrying rather than asking the user to rename repeatedly.

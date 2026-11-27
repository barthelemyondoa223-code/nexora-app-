---
name: Google Gemini post drafting
description: User-confirmed behavior for generated social post copy and hashtags
---

**Rule:** Keep Gemini-generated captions and hashtags separate in the publication form. Generated content is an editable draft and must never publish automatically.

**Why:** The user confirmed text generation works and explicitly requested generated hashtags be extracted into the dedicated hashtag field.

**How to apply:** Return both fields from generation, normalize and deduplicate hashtags, preserve hashtags already entered, and leave the existing post-save flow unchanged.

**Rule:** Use Google Gemini first for post images; prefer `GEMINI_API_KEY`, fall back to `GOOGLE_API_KEY`, then search Openverse without a key. If Openverse fails, use Pixabay only when `PIXABAY_API_KEY` exists; otherwise create a local gradient visual. Never fall back to Pollinations.

**Why:** The user wants image generation to remain usable through provider failures without a blocking error, while keeping unreliable Pollinations out of the image flow and avoiding a Pexels key requirement.

**How to apply:** Keep all results in preview until confirmation, then upload to owned storage and save the `/uploads/` URL rather than Base64. Query only Openverse CC0/public-domain results; show “Image générée par recherche intelligente” for that fallback and a local-fallback label for the gradient. Missing keys must not block a local visual.

**Rule:** Validate AI interactions with deterministic provider responses in the browser while retaining a real authenticated session, rather than repeatedly contacting external generation services.

**Why:** The user requires controlled responses for regression checks and prohibits shipping an authentication bypass. This keeps verification independent of provider quota and availability without weakening account security.

**How to apply:** Keep response interception in test runners only; do not introduce an application mock mode or treat simulated provider availability as verified live provider availability.

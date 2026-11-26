---
name: Google Gemini post drafting
description: User-confirmed behavior for generated social post copy and hashtags
---

**Rule:** Keep Gemini-generated captions and hashtags separate in the publication form. Generated content is an editable draft and must never publish automatically.

**Why:** The user confirmed text generation works and explicitly requested generated hashtags be extracted into the dedicated hashtag field.

**How to apply:** Return both fields from generation, normalize and deduplicate hashtags, preserve hashtags already entered, and leave the existing post-save flow unchanged.

**Rule:** Use Pollinations URLs without an API key for image generation; do not silently fall back to Google or any paid provider. Google remains the provider for text generation.

**Why:** The user explicitly changed the image-generation plan to Pollinations to avoid configuring Google billing.

**How to apply:** Keep the requested square image URL flow and explicit confirmation before attaching it. A constructed URL is not proof of successful generation: wait for the browser image to load, and report Pollinations failures honestly. Descriptions embedded in third-party URLs must not be presented as private.

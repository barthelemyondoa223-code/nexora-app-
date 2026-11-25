---
name: Google Gemini post drafting
description: User-confirmed behavior for generated social post copy and hashtags
---

**Rule:** Keep Gemini-generated captions and hashtags separate in the publication form. Generated content is an editable draft and must never publish automatically.

**Why:** The user confirmed text generation works and explicitly requested generated hashtags be extracted into the dedicated hashtag field.

**How to apply:** Return both fields from generation, normalize and deduplicate hashtags, preserve hashtags already entered, and leave the existing post-save flow unchanged.

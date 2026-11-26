---
name: Google Gemini post drafting
description: User-confirmed behavior for generated social post copy and hashtags
---

**Rule:** Keep Gemini-generated captions and hashtags separate in the publication form. Generated content is an editable draft and must never publish automatically.

**Why:** The user confirmed text generation works and explicitly requested generated hashtags be extracted into the dedicated hashtag field.

**How to apply:** Return both fields from generation, normalize and deduplicate hashtags, preserve hashtags already entered, and leave the existing post-save flow unchanged.

**Rule:** Do not automatically retry paid image generation or silently switch image models after a provider error. Closing the browser preview must not be described as cancelling Google billing.

**Why:** Google's SDK documents that client cancellation does not cancel an operation already running at Google; it can still be charged. Automatic retries can spend additional quota without a new user confirmation.

**How to apply:** Keep provider failures explicit, disable SDK retries for image creation, and let the user explicitly request another generation. Recheck current Google documentation before reviving an Imagen model: Google has retired Imagen from the Gemini API.

---
name: Routage IA multi-fournisseurs
description: Validation utilisateur de l’architecture DeepSeek/Gemini du Command Center
---

**Rule:** Treat the current multi-agent provider routing as user-validated; a DeepSeek 402 is a quota/balance issue, not by itself a reason to redesign the routing.

**Why:** The user explicitly confirmed the architecture after a live DeepSeek 402 successfully fell back to Gemini.

**How to apply:** Preserve the approved routing unless the user asks to change provider strategy or DeepSeek account availability changes.

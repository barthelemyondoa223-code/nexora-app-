---
name: Seed vidéo sans perte
description: Décision de stockage des clés d’idempotence pour les vidéos de démonstration.
---
Conserver les clés de seed dans une table distincte, liée aux publications de démonstration, au lieu d’ajouter une contrainte unique à la table sociale déjà remplie.

**Why:** `drizzle-kit push` a proposé de tronquer `social_posts` pour ajouter une contrainte unique, même sur une colonne nullable; les publications existantes doivent rester intactes.

**How to apply:** Toute nouvelle donnée seedée dans une table utilisateur existante doit avoir une stratégie d’idempotence qui ne requiert ni purge ni contrainte destructive sur les lignes utilisateur.

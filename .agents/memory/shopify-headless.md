---
name: Catalogue Headless Shopify
description: Choix de connexion du catalogue Shopify et permissions minimales
---

Le catalogue doit privilégier le domaine et le jeton privé Headless fournis dans les Secrets, conformément au choix explicite de l’utilisateur.

**Why:** La connexion gérée par Replit pointait vers une autre boutique dont le catalogue était vide; le jeton privé permet de lire la boutique réelle de l’utilisateur. Un retour HTTP 200 avec une liste vide ne prouve pas un jeton invalide.

**How to apply:** Ne pas remplacer cette connexion par une nouvelle boutique gérée lors de travaux futurs. Ne pas basculer silencieusement vers une autre boutique si les Secrets configurés échouent. Ne jamais afficher ni journaliser les jetons.

La disponibilité à la vente suffit à afficher le catalogue; les quantités exactes de stock ne doivent pas être indispensables.

**Why:** Le jeton Headless permet de lire les produits mais pas les quantités d’inventaire. Demander ces quantités produisait des erreurs GraphQL et bloquait tout le catalogue.

**How to apply:** Si une fonctionnalité exige des quantités précises, demander explicitement la permission supplémentaire; ne pas déduire une quantité réelle à partir du seul statut disponible.

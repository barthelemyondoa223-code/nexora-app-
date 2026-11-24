---
name: Abonnements en test interne
description: Activation réelle des droits de test sans paiement ni rôle administrateur automatique
---

L’utilisateur demande l’activation des avantages des paliers par sélecteur interne et par parcours de paiement Sandbox persistant en PostgreSQL, sans Stripe ni Whop. Les achats/abonnements de test emploient des crédits fictifs et ne doivent pas être confondus avec des paiements ou commandes réels.

**Why:** il a explicitement demandé des achats de produits et abonnements testables en développement, tout en gardant le paiement réel désactivé.

**How to apply:** ne pas remettre les avantages en simple liste préparatoire ni conditionner les essais au paiement réel. Garder le sélecteur de droits distinct des débits Sandbox; isoler les commandes/crédits fictifs du Shopify réel, de l’inventaire et du rôle administrateur.

L’utilisateur a défini l’accès complet au Command Center comme un avantage Business Studio, tout en maintenant qu’aucun palier ne donne automatiquement un rôle administrateur sans validation.

**Why:** le bénéfice commercial et le rôle administrateur ne doivent pas être confondus.

**How to apply:** donner un droit spécifique au Command Center plutôt que promouvoir automatiquement un abonné en administrateur. Isoler ses données de celles des autres comptes et du Shopify du projet.

L’utilisateur considère les contrôles vendeur/admin côté code comme validés pour l’instant et effectuera lui-même les tests interactifs avec ses comptes.

**Why:** l’utilisateur a accepté cette répartition des vérifications.

**How to apply:** ne pas bloquer les améliorations des abonnements en attendant ces tests; ne pas prétendre les avoir exécutés.

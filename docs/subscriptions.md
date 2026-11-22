# Abonnements NEXORA SOCIAL — préparation sans paiement

## Politique actuelle

- Basic est gratuit et disponible.
- Premium (créateurs), Pro (commerce) et VIP (équipes) sont des propositions à valider.
- Leurs tarifs sont **à définir**. Les avantages annoncés sont des objectifs non activés, pas des promesses de service déjà livré.
- Aucun Stripe, Whop, essai automatique, carte bancaire, débit ni webhook n’est configuré.
- Aucun accès existant n’est retiré. Les contrôles de rôle vendeur/admin restent inchangés.

## État enregistré

Une ligne par profil conserve le palier, l’état, l’intérêt pour une offre, une éventuelle fin de période et l’intention de résilier en fin de période.

- Par défaut : `basic`, `none`, aucun intérêt et aucune échéance.
- États préparés : `none`, `trialing`, `active`, `past_due`, `canceled`, `expired`.
- L’API initialise la ligne au premier chargement sans remplacer une ligne existante.
- Le membre peut uniquement modifier son **intérêt** pour une offre préparatoire ou le retirer. Cela ne modifie jamais le palier, l’état ou le rôle.
- Aucun endpoint n’active, ne résilie ni ne renouvelle un abonnement pendant cette phase.
- L’accès effectif reste **Basic pour tous les états**, même si une ligne indique un palier supérieur.
- L’interface ne déduit pas de paiement ni de prochaine facture depuis une date en base.
- Une erreur de chargement affiche un état indisponible sans bloquer le reste de l’application.

## Séparation des accès

| Espace | Règle actuelle |
| --- | --- |
| Fonctions sociales et boutique | Authentification habituelle, aucun abonnement requis |
| Nexora AI | Authentification, limites existantes, disponibilité/crédits du fournisseur |
| Studio Vendeur | Rôle vendeur ou administrateur, jamais accordé par un palier |
| Administration / Command Center | Rôle administrateur, jamais accordé par VIP |
| Wallet | Non activé |
| Achats Shopify | Parcours distinct des abonnements Nexora |

## Avant une activation payante ultérieure

Faire valider tarifs, devise, quotas et avantages réellement livrés. Choisir ensuite explicitement un prestataire et définir les transitions vérifiées, renouvellements, annulations, remboursements et règles de grâce. Ajouter les références de facturation, événements idempotents et un historique avant tout octroi de droits. Ne jamais activer un abonnement à partir d’un clic, d’un intérêt enregistré ou d’un retour navigateur de paiement.

## Vérification

`npx tsx --test server/subscriptions.test.ts` vérifie la politique de préparation. Le schéma se déploie en développement avec `npm run db:push`.

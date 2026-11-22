# Abonnements NEXORA SOCIAL — préparation sans paiement

## Politique actuelle

- **Basic / Découverte : 0 $ USD / mois.** Visionnage illimité, achats en boutique, profil standard.
- **Créateur Pro : 9,99 $ USD / mois ou 95 $ USD / an.** Ouverture de boutique vendeur, publication illimitée, agents IA de base et badge vérifié, en plus de Basic.
- **Business Studio : 24,99 $ USD / mois ou 239 $ USD / an.** Tout Créateur Pro, accès complet au Command Center, agents IA avancés, commissions réduites et mise en avant prioritaire.
- Les montants annuels sont des totaux pour une année, pas des prix mensuels. Les prix sont centralisés en centimes USD dans le catalogue partagé avec l’API et l’interface.
- Les avantages payants sont définis mais **non activés** dans ce mode préparatoire. Aucun taux de commission réduit ni quota IA n’est inventé.
- Aucun palier ne donne automatiquement un rôle administrateur sans validation.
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
| Administration / Command Center | Rôle administrateur actuellement requis, sans attribution automatique par abonnement |
| Wallet | Non activé |
| Achats Shopify | Parcours distinct des abonnements Nexora |

Les identifiants internes existants restent stables : `basic` désigne Basic / Découverte, `premium` Créateur Pro, et `pro` Business Studio. `vip` est retiré du catalogue et ne peut plus être sélectionné; les anciennes lignes sont préservées et leur intérêt peut être retiré. Aucune modification destructive de la base n’est nécessaire.

Le futur accès Business Studio au Command Center devra être distinct du rôle administrateur global. Pendant cette préparation, les contrôles existants du serveur restent en place et aucun accès n’est attribué par un choix d’offre. Le badge vérifié n’est pas attribué sur une simple déclaration d’intérêt.

## Avant une activation payante ultérieure

Les tarifs et la devise USD sont définis ci-dessus. Avant activation, préciser les quotas IA et les taux de commission, puis vérifier la livraison des avantages. Choisir ensuite explicitement un prestataire et définir les transitions vérifiées, renouvellements, annulations, remboursements et règles de grâce. Ajouter les références de facturation, événements idempotents et un historique avant tout octroi de droits. Ne jamais activer un abonnement à partir d’un clic, d’un intérêt enregistré ou d’un retour navigateur de paiement.

## Vérification

`npx tsx --test server/subscriptions.test.ts` vérifie la politique de préparation. Le schéma se déploie en développement avec `npm run db:push`.

# Nexora Social

## Lancer l’application sur Replit

- Le workflow **Start application** exécute `npm run dev`; le serveur Express et Vite partagent le port 5000.
- Les dépendances Node.js sont déclarées dans `package.json` et verrouillées dans `package-lock.json`.
- `npm run build` construit l’interface et vérifie le code du serveur.
- `npm run typecheck` vérifie le code React.
- `npm run db:push` applique le schéma Drizzle à la base PostgreSQL de développement. Les changements du schéma de production passent par le flux Publish de Replit.

L’authentification utilise Clerk géré par Replit. L’accueil public présente le produit; les connexions réelles passent par `/sign-in` et `/sign-up`, puis `/user-portal`. Les API privées vérifient la session et le rôle côté serveur. Les informations de profil se modifient dans Paramètres et persistent dans PostgreSQL.

Pour affecter le rôle administrateur initial, configurez `NEXORA_ADMIN_EMAILS` comme secret Replit avec une ou plusieurs adresses vérifiées, séparées par des virgules, avant leur première connexion. Ce rôle est attribué uniquement à la création du profil, pour ne pas rétablir automatiquement des droits révoqués. Sans cette configuration, les comptes commencent avec le rôle membre.

Les écrans utilisent les données réelles de PostgreSQL et Shopify. Les services indisponibles sont indiqués explicitement sans fausse confirmation. Les rôles vendeur/admin sont contrôlés côté serveur.

Les abonnements sont en préparation sans prestataire de paiement. Basic / Découverte coûte 0 $ USD/mois; Créateur Pro 9,99 $ USD/mois ou 95 $ USD/an; Business Studio 24,99 $ USD/mois ou 239 $ USD/an. Les avantages payants restent non activés. Aucun palier ne donne automatiquement un rôle administrateur sans validation. L’intérêt enregistré pour une offre ne constitue pas un abonnement. Ne pas connecter Stripe ou Whop pendant cette préparation, ni bloquer l’application sur le paiement. Voir `docs/subscriptions.md` pour les avantages, règles et états.

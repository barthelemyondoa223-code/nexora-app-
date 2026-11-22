# Nexora Social

## Lancer l’application sur Replit

- Le workflow **Start application** exécute `npm run dev`; le serveur Express et Vite partagent le port 5000.
- Les dépendances Node.js sont déclarées dans `package.json` et verrouillées dans `package-lock.json`.
- `npm run build` construit l’interface et vérifie le code du serveur.
- `npm run typecheck` vérifie le code React.
- `npm run db:push` applique le schéma Drizzle à la base PostgreSQL de développement. Les changements du schéma de production passent par le flux Publish de Replit.

L’authentification utilise Clerk géré par Replit. L’accueil public présente le produit; les connexions réelles passent par `/sign-in` et `/sign-up`, puis `/user-portal`. Les API privées vérifient la session et le rôle côté serveur. Les informations de profil se modifient dans Paramètres et persistent dans PostgreSQL.

Pour affecter le rôle administrateur initial, configurez `NEXORA_ADMIN_EMAILS` comme secret Replit avec une ou plusieurs adresses vérifiées, séparées par des virgules, avant leur première connexion. Ce rôle est attribué uniquement à la création du profil, pour ne pas rétablir automatiquement des droits révoqués. Sans cette configuration, les comptes commencent avec le rôle membre.

Les données de démonstration sont limitées à l’aperçu de développement et signalées comme telles. En production, un espace compte permet de modifier le profil, gérer sa sécurité via Clerk et se déconnecter. Les autres espaces restent fermés tant que leurs services réels ne sont pas branchés.

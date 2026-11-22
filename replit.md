# Nexora Social

## Lancer l’application sur Replit

- Le workflow **Start application** exécute `npm run dev`; le serveur Express et Vite partagent le port 5000.
- Les dépendances Node.js sont déclarées dans `package.json` et verrouillées dans `package-lock.json`.
- `npm run build` construit l’interface et vérifie le code du serveur.
- `npm run typecheck` vérifie le code React.
- `npm run db:push` applique le schéma Drizzle à la base PostgreSQL de développement. Les changements du schéma de production passent par le flux Publish de Replit.

L’authentification utilise Clerk géré par Replit. Le provisionnement Clerk a besoin d’un nom de projet Replit valide; avant cette configuration, l’application affiche un écran d’état et n’accepte pas de connexion simulée.

Pour affecter le rôle administrateur initial, configurez `NEXORA_ADMIN_EMAILS` comme secret Replit avec une ou plusieurs adresses vérifiées, séparées par des virgules. Sans cette configuration, les comptes commencent avec le rôle membre.

Les données de démonstration sont limitées à l’aperçu de développement et signalées comme telles. La version de production reste fermée tant que les services réels des écrans ne sont pas encore branchés.

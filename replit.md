# Nexora Social

## Lancer l’application sur Replit

- Le workflow **Start application** exécute `npm run dev`; le serveur Express et Vite partagent le port 5000.
- Les dépendances Node.js sont déclarées dans `package.json` et verrouillées dans `package-lock.json`.
- `npm run build` construit l’interface et vérifie le code du serveur.
- `npm run typecheck` vérifie le code React.
- `npm run db:push` applique le schéma Drizzle à la base PostgreSQL de développement. Les changements du schéma de production passent par le flux Publish de Replit.

### État après restauration de l’import

Les dépendances sont installées et le schéma de développement est initialisé. Le workflow démarre sur le port 5000; `npm run typecheck` et `npm run build` réussissent. `/api/health` confirme la connexion PostgreSQL.

Clerk n’est pas encore provisionné dans cet environnement : le service reçoit toujours le nom `NEXORA-SOCIAL.zip` et le refuse, même après le changement de nom signalé dans l’éditeur. Tant que ce blocage persiste, l’interface affiche son écran de configuration manquante et les API privées restent fermées (503). Reprendre le provisionnement Clerk une fois le nom du projet effectivement mis à jour; ne pas contourner l’authentification. xAI et Shopify restent des services optionnels à reconnecter pour leurs fonctionnalités.

L’authentification utilise Clerk géré par Replit. L’accueil public présente le produit; les connexions réelles passent par `/sign-in` et `/sign-up`, puis `/user-portal`. Les API privées vérifient la session et le rôle côté serveur. Les informations de profil se modifient dans Paramètres et persistent dans PostgreSQL.

Pour affecter le rôle administrateur initial, configurez `NEXORA_ADMIN_EMAILS` comme secret Replit avec une ou plusieurs adresses vérifiées, séparées par des virgules, avant leur première connexion. Ce rôle est attribué uniquement à la création du profil, pour ne pas rétablir automatiquement des droits révoqués. Sans cette configuration, les comptes commencent avec le rôle membre.

Les écrans utilisent les données réelles de PostgreSQL et Shopify. Les services indisponibles sont indiqués explicitement sans fausse confirmation. Les rôles vendeur/admin sont contrôlés côté serveur.

Basic / Découverte coûte 0 $ USD/mois; Créateur Pro 9,99 $ USD/mois ou 95 $ USD/an; Business Studio 24,99 $ USD/mois ou 239 $ USD/an. Dans l’aperçu de développement, le sélecteur d’Abonnements permet de modifier son propre palier de test avec persistance et journalisation; NexWallet permet aussi des achats et abonnements avec des crédits fictifs Sandbox enregistrés dans PostgreSQL. Aucun paiement bancaire réel n’est activé. Les droits de test sont ignorés en production et ne changent jamais le rôle administrateur. Stripe et Whop ne sont pas configurés.

Créateur Pro ouvre une boutique Nexora personnelle, les agents Creator/Support et le badge de palier. Business Studio ouvre tous les agents et son Command Center personnel, sans accès administrateur global ni accès automatique au Shopify du projet. Les publications restent sans quota de palier. Les catalogues vendeurs sont persistants et isolés par propriétaire; les commandes Nexora ne sont que des essais Sandbox en développement. Les appels IA nécessitent toujours les crédits xAI. Voir `docs/subscriptions.md` et `docs/sandbox-commerce.md` pour les limites et contrôles.

Le Command Center propose aussi une simulation locale explicite en développement, sans génération xAI ni consommation de crédits. Le mode, les résultats déterministes, journaux et décisions sont persistants et clairement étiquetés; l’état réel du fournisseur reste affiché. Une erreur xAI ne doit jamais déclencher silencieusement une réponse simulée. Les mêmes droits Business Studio/admin et règles de propriété s’appliquent aux simulations.

Le Studio Créateur gère les vidéos par compte (brouillons, liens HTTPS directs, affiches, publication synchronisée au flux et suppression confirmée). Basic conserve le droit de publier; seule la priorité de mise en avant nécessite Business Studio ou un Admin indépendant. Les tests vidéo du Command Center sont locaux et liés aux vidéos personnelles; le tableau de bord ne contacte pas xAI par défaut et indique son état réel non vérifié. Aucun hébergement ou générateur vidéo n’est ajouté. Voir `docs/creator-videos.md` pour les contrôles et tests manuels.

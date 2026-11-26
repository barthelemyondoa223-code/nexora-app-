# Nexora Social

## Lancer l’application sur Replit

- Le workflow **Start application** exécute `npm run dev`; le serveur Express et Vite partagent le port 5000.
- Les dépendances Node.js sont déclarées dans `package.json` et verrouillées dans `package-lock.json`.
- `npm run build` construit l’interface et vérifie le code du serveur.
- `npm run typecheck` vérifie le code React.
- Les **Temps forts** du profil acceptent des images (15 Mo maximum) et des vidéos MP4/WebM (100 Mo, 60 secondes maximum). Les publications déjà mises en avant sont conservées. Les nouveaux imports utilisent le stockage local sécurisé existant (`uploads/`) et PostgreSQL; ils sont publics seulement après l’ajout au profil. `ffmpeg`/`ffprobe` vérifie la durée côté serveur. Ce stockage local n’est pas une sauvegarde cloud; prévoir une solution durable avant d’en dépendre pour un déploiement.
- `npx tsx --test server/profileHighlights.test.ts server/profileFeatures.test.ts server/uploads.test.ts` vérifie les imports, la lecture par plages, la persistance, la propriété et la visibilité.
- `npm run db:push` applique le schéma Drizzle à la base PostgreSQL de développement. Les changements du schéma de production passent par le flux Publish de Replit.

### État après restauration de l’import

Les dépendances sont installées et le schéma de développement est initialisé. Le workflow démarre sur le port 5000; `npm run typecheck` et `npm run build` réussissent. `/api/health` confirme la connexion PostgreSQL.

L’accueil public fonctionne même si Clerk n’est pas configuré. Dans ce cas, l’application affiche un aperçu sans session de démonstration; l’inscription, la connexion et les API privées restent fermées. La configuration des clés côté navigateur et serveur est vérifiée avant de charger les pages Clerk. Les pages publiques `/` et `/sign-in` ont été vérifiées avec Clerk actif; `/api/me` refuse les visiteurs non connectés (401). L’interface après connexion n’a pas été vérifiée.

Les intégrations externes sont facultatives au démarrage. Les catalogues et pages Boutique restent visibles sans Shopify et indiquent clairement que la boutique doit être reconnectée; les actions dépendantes du fournisseur renvoient une indisponibilité explicite. Le statut xAI peut être indisponible sans bloquer le Command Center; une simulation locale explicitement sélectionnée reste distincte de toute exécution réelle. L’absence d’un fournisseur ne donne aucun accès utilisateur ni rôle supplémentaire.

Le bouton **Générer avec l’IA** dans Créer une publication utilise l’intégration Google Gemini côté serveur et `GOOGLE_API_KEY`. Il génère un brouillon modifiable; rien n’est publié automatiquement. La légende et les hashtags générés sont renvoyés séparément vers leurs champs respectifs, sans effacer les hashtags déjà saisis. La génération est réservée aux comptes connectés et limitée par compte. Google a remplacé son ancien SDK JavaScript `@google/generative-ai` par le SDK maintenu `@google/genai`; le modèle Flash-Lite configuré est `gemini-3.5-flash-lite`. Les erreurs 429 (quota/limite) et 503 (surcharge temporaire) reçoivent des messages distincts, sans divulguer les détails bruts du fournisseur.

Le bouton **Générer une image** utilise Pollinations sans clé, via `POST /api/generate-image` (session Clerk obligatoire, 3 liens/minute/compte). La route construit seulement `https://image.pollinations.ai/prompt/{encodeURIComponent(description)}?width=1024&height=1024&nologo=true&seed={nombre}` et renvoie `{imageUrl,provider:"pollinations"}`. Aucun appel Google, import local ou enregistrement automatique n’est effectué. Le navigateur charge l’image externe; la confirmation reste désactivée jusqu’au chargement réussi, avec erreur propre et délai maximal de deux minutes. La confirmation associe directement l’URL au brouillon Photo sans effacer le texte ni les hashtags; un média existant n’est remplacé qu’après confirmation. La description devient visible dans l’URL transmise à Pollinations : ne pas y inclure de données confidentielles. Les contrôles de visibilité de la publication restent actifs, mais ne rendent pas l’URL tierce privée et ne garantissent pas la disponibilité ou l’immutabilité de l’image. Le point d’accès gratuit peut répondre 503 lorsqu’il est saturé; l’interface ne doit pas présenter la simple construction d’un lien comme une génération réussie. `GOOGLE_API_KEY` reste utilisée uniquement pour les autres fonctions Google, notamment le texte.

`node --import tsx --test server/generateImage.test.ts server/generatedImagePublication.test.ts scripts/aiImageApi.test.ts` vérifie l’encodage Pollinations, l’authentification, les limites, les erreurs et l’enregistrement PostgreSQL direct de l’URL sans import.

Pour réactiver les fonctions ultérieurement :

- **Clerk (comptes et espaces privés)** : reconnecter/configurer Clerk dans l’outil Auth de Replit. Les valeurs `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY` et `VITE_CLERK_PUBLISHABLE_KEY` doivent être provisionnées pour le serveur et le navigateur; ne pas les ajouter au code ni remplacer l’authentification par un compte fictif.
- **Shopify (catalogue, stock/commandes vendeur et checkout Shopify)** : reconnecter le connecteur Replit **Shopify Store**. Aucun accès Shopify n’est requis pour afficher l’aperçu ou démarrer le serveur.
- **xAI (réponses IA et missions réelles)** : connecter l’intégration Replit **xAI**. Les missions locales de test sont clairement étiquetées, sans appel xAI et sans réponse simulée en cas d’échec du fournisseur.
- **Chiffrement des connecteurs vendeur propres aux utilisateurs** : conserver `SESSION_SECRET` ou définir `NEXORA_CONNECTOR_ENCRYPTION_KEY`; sans secret, cette fonction refuse de stocker des identifiants.
- **Premier rôle administrateur** : `NEXORA_ADMIN_EMAILS` est un réglage facultatif, pas une clé de service; il ne s’applique qu’à la création initiale du profil.

PostgreSQL reste une dépendance obligatoire pour les fonctions de compte et les données persistées. Sa vérification et les contrôles d’authentification, de rôle et de propriété côté serveur ne sont pas désactivés en mode aperçu.

L’authentification utilise Clerk géré par Replit. L’accueil public présente le produit; les connexions réelles passent par `/sign-in` et `/sign-up`, puis `/user-portal`. Les API privées vérifient la session et le rôle côté serveur. Les informations de profil se modifient dans Paramètres et persistent dans PostgreSQL.

Pour affecter le rôle administrateur initial, configurez `NEXORA_ADMIN_EMAILS` comme secret Replit avec une ou plusieurs adresses vérifiées, séparées par des virgules, avant leur première connexion. Ce rôle est attribué uniquement à la création du profil, pour ne pas rétablir automatiquement des droits révoqués. Sans cette configuration, les comptes commencent avec le rôle membre.

Les écrans utilisent les données réelles de PostgreSQL et Shopify. Les services indisponibles sont indiqués explicitement sans fausse confirmation. Les rôles vendeur/admin sont contrôlés côté serveur.

Basic / Découverte coûte 0 $ USD/mois; Créateur Pro 9,99 $ USD/mois ou 95 $ USD/an; Business Studio 24,99 $ USD/mois ou 239 $ USD/an. Dans l’aperçu de développement, le sélecteur d’Abonnements permet de modifier son propre palier de test avec persistance et journalisation; NexWallet permet aussi des achats et abonnements avec des crédits fictifs Sandbox enregistrés dans PostgreSQL. Aucun paiement bancaire réel n’est activé. Les droits de test sont ignorés en production et ne changent jamais le rôle administrateur. Stripe et Whop ne sont pas configurés.

Créateur Pro ouvre une boutique Nexora personnelle, les agents Creator/Support et le badge de palier. Business Studio ouvre tous les agents et son Command Center personnel, sans accès administrateur global ni accès automatique au Shopify du projet. Les publications restent sans quota de palier. Les catalogues vendeurs sont persistants et isolés par propriétaire; les commandes Nexora ne sont que des essais Sandbox en développement. Les appels IA nécessitent toujours les crédits xAI. Voir `docs/subscriptions.md` et `docs/sandbox-commerce.md` pour les limites et contrôles.

Le Command Center propose aussi une simulation locale explicite en développement, sans génération xAI ni consommation de crédits. Le mode, les résultats déterministes, journaux et décisions sont persistants et clairement étiquetés; l’état réel du fournisseur reste affiché. Une erreur xAI ne doit jamais déclencher silencieusement une réponse simulée. Les mêmes droits Business Studio/admin et règles de propriété s’appliquent aux simulations.

Le Studio Créateur gère les vidéos par compte (brouillons, liens HTTPS directs, affiches, publication synchronisée au flux et suppression confirmée). Basic conserve le droit de publier; seule la priorité de mise en avant nécessite Business Studio ou un Admin indépendant. Les tests vidéo du Command Center sont locaux et liés aux vidéos personnelles; le tableau de bord ne contacte pas xAI par défaut et indique son état réel non vérifié. Aucun hébergement ou générateur vidéo n’est ajouté. Voir `docs/creator-videos.md` pour les contrôles et tests manuels.

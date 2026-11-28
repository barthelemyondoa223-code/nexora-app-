# Studio Créateur vidéo — NEXORA SOCIAL

## Fonctionnement et limites

- Studio accessible depuis le menu **Studio Créateur**, ou **Publier → Studio Créateur** sur mobile.
- Tous les comptes authentifiés peuvent créer et publier des vidéos, sans quota de palier supplémentaire : l’accès Basic existant est conservé.
- Une vidéo comporte un titre, une légende, un lien direct HTTPS, une affiche HTTPS facultative et une option de mise en avant.
- Il s’agit de références à des médias hébergés ailleurs, pas d’un téléversement ou d’une génération IA. Le navigateur doit pouvoir lire le fichier (par exemple MP4/WebM) sans authentification; les liens de pages YouTube ne conviennent pas. Aucun média n’est téléchargé par le serveur.
- L’auteur est toujours le compte authentifié. Aucun champ d’attribution ni paramètre de rôle n’est accepté dans les formulaires/API.
- Brouillons privés au propriétaire; publications visibles dans le flux, le profil et la vitrine du Studio. Les vidéos déjà publiées sont rattachées au Studio lors de son ouverture par leur auteur, sans dupliquer les publications ni leurs réactions.
- Une publication répétée ne crée pas de doublon. Modifier une vidéo publiée synchronise le média et la légende de la publication existante.
- La mise en avant est un avantage Business Studio ou un droit d’un Admin déjà validé. Elle donne priorité dans le flux et la vitrine, sans achat publicitaire ni nombre de vues garanti. Une rétrogradation retire cette priorité immédiatement.
- Le rôle `creator` ou un palier payant n’accorde jamais le rôle Admin. Même un Admin ne peut pas modifier une vidéo appartenant à un autre compte via ce Studio.
- La suppression demande confirmation : elle retire la vidéo et sa publication liée, avec les réactions/commentaires associés. Elle ne supprime pas le fichier chez son hébergeur externe.
- PostgreSQL conserve vidéos, auteurs, publications et liens de missions. Les instantanés et journaux de missions restent présents après suppression d’une vidéo; le lien direct vers celle-ci devient nul.

## Command Center — tests locaux

Le panneau **Missions liées à vos vidéos** affiche les vidéos personnelles avec un lecteur d’aperçu. Il propose Creator et Executive, plus une option d’approbation humaine.

- Le lancement nécessite le droit Command Center (Business Studio ou rôle Admin indépendant), ainsi que l’environnement de développement.
- Le serveur vérifie à nouveau le propriétaire de la vidéo. La mission stocke son identifiant et un instantané du titre, de la légende et du lien, sans consulter ce lien.
- Les résultats et décisions sont explicitement des simulations déterministes, pas des analyses ou créations vidéo IA.
- Aucun appel xAI, aucun outil externe, aucune publication automatique et aucune consommation de jetons. Le mode local est celui proposé par défaut en développement.
- Le tableau de bord Command Center ne contacte pas non plus xAI pour lister les modèles en mode local. Son avertissement indique que l’état réel est **non vérifié**; un blocage 403 ou crédits n’est pas résolu.
- Les anciens appels réels explicites restent distincts et ne sont pas convertis silencieusement en simulations. La route de statut réel n’est pas utilisée par ce parcours.
- Les contrôles d’agent en pause, de propriété des approbations et de limite locale existants restent applicables.

## Tests manuels

1. Ouvrir l’aperçu sur le port **5000**, se connecter à un premier compte, choisir **Basic** dans le sélecteur interne des abonnements.
2. Ouvrir **Publier → Studio Créateur → Nouveau brouillon**. Saisir un titre, une légende et le lien HTTPS direct d’une vidéo que vous êtes autorisé à diffuser. L’affiche est facultative. Vérifier le lecteur d’aperçu et enregistrer.
3. Actualiser la page : le brouillon doit rester dans **Mes vidéos** et ne pas apparaître dans la vitrine. Dans un second compte, il ne doit pas apparaître dans **Mes vidéos**.
4. Modifier le brouillon, enregistrer, puis **Publier**. Vérifier l’auteur dans le profil et la vitrine, et la lecture dans le flux. Une nouvelle tentative ne doit pas créer une deuxième publication. Modifier ensuite la légende et vérifier sa synchronisation dans le flux.
5. Depuis **Publier**, créer une publication vidéo classique; elle doit aussi être présente dans le Studio. Les anciennes publications vidéo doivent être reprises avec leur auteur original.
6. Passer le premier compte à **Créateur Pro** : la gestion reste accessible mais pas la priorité Business. Passer à **Business Studio**, modifier une vidéo, cocher **Mettre en avant**, enregistrer : elle doit être prioritaire dans la vitrine/flux. Revenir à Basic pour vérifier que sa priorité disparaît, sans effacer la vidéo.
7. Revenir à Business Studio et ouvrir **Command Center → Missions liées à vos vidéos**. L’avertissement doit indiquer le mode local et un état xAI non vérifié. Choisir **Creator**, puis **Créer mission locale**. Vérifier la mission liée, le résultat étiqueté et le journal. Aucune vidéo ne doit être publiée automatiquement.
8. Choisir **Executive**, cocher **Tester l’approbation humaine**, lancer une mission. Dans **Approbations**, accepter puis vérifier l’état terminé. Refaire avec un rejet pour vérifier l’état bloqué. Une consigne détectée comme sensible peut aussi imposer une approbation.
9. Vérifier qu’un compte Basic/Créateur Pro n’obtient ni Command Center ni administration via le Studio. Un second compte Business ne doit pas pouvoir modifier, supprimer ou utiliser dans une mission les vidéos du premier.
10. Supprimer une vidéo après lecture de la confirmation : la publication liée doit disparaître; ses missions et journaux de test doivent rester consultables.

Les liens de média sont lus par votre navigateur et peuvent être bloqués par l’hébergeur ou le format du fichier; l’interface affiche alors une erreur de lecture. Ces lectures ne sont pas des appels xAI.

## Vérifications automatiques

```sh
npx tsx --test server/creatorVideos.test.ts server/aiLegacyApproval.test.ts server/subscriptions*.test.ts
npm run typecheck
npm run build
npm run lint
```

Les tests emploient un serveur HTTP isolé et des comptes synthétiques en PostgreSQL de développement, supprimés en fin de test. Ils ne contournent pas l’authentification de l’application. Toute tentative d’appel HTTP hors du serveur de test fait échouer le parcours vidéo.

## Fichiers ajoutés ou modifiés pour cette étape

- Base/API : `shared/schema.ts`, `server/index.ts`, `server/creatorVideos.ts`, `server/creatorVideoPolicy.ts`, `server/social.ts`.
- Analyses vidéo avec fournisseur réel : `server/ai.ts`, `src/lib/aiApi.ts`, `src/components/VideoCommandPanel.tsx`. Seuls le titre et la légende sont transmis; le fichier vidéo n’est pas analysé visuellement.
- Espace et navigation : `src/pages/CreatorStudio.tsx`, `src/lib/creatorVideosApi.ts`, `src/components/VideoCommandPanel.tsx`, `src/pages/CommandCenter.tsx`, `src/pages/Publish.tsx`, `src/components/Sidebar.tsx`, `src/types.ts`, `src/App.tsx`.
- Tests : `server/creatorVideos.test.ts`.
- Documentation : ce fichier, `docs/subscriptions.md`, `replit.md`; la règle de simulation sans appel fournisseur a aussi été précisée dans la mémoire projet.

La modification de schéma est additive : table `creator_videos` et lien nullable vers une vidéo dans `ai_missions`. Aucun paiement, secret API ou fournisseur supplémentaire n’est requis.

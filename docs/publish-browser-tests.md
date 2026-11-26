# Régressions navigateur : image IA dans une publication

## Exécuter

```sh
npx playwright install chromium
E2E_BASE_URL="https://<domaine-de-developpement>" \
E2E_STORAGE_STATE="generated-artifacts/auth/clerk.json" \
npm run test:publish-browser
```

Sur Replit/Nix, Chromium système est déclaré dans `.replit`; ajouter
`E2E_CHROMIUM_EXECUTABLE="$(command -v chromium)"` à la commande évite
de dépendre des bibliothèques Linux du navigateur téléchargé par Playwright.

Le serveur doit être démarré (`npm run dev`). Utiliser exclusivement le domaine
de développement et une session d’un compte de test connecté par Clerk.
Le fichier Playwright `storageState` doit être fourni par l’environnement de
test après connexion réelle. Pour le navigateur de test Replit, utiliser
`signInClerkUser` suivant le guide Clerk de test, puis exporter le contexte
connecté avec `context.storageState({ path: … })` si le runner le permet.
Un autre runner peut exporter une session de test déjà connectée.
Ne jamais mettre ce fichier, ses cookies ou un lien de connexion dans Git,
les journaux ou un rapport. `generated-artifacts/` est exclu de Git et du
déploiement. Supprimer le fichier de session après le test.

La configuration refuse de démarrer sans session fournie; un compte expiré
fait échouer le contrôle `/api/me`, sans transformer le test en succès ignoré.
Aucun compte fictif, alias de Clerk ou chemin de contournement n’est livré.
La suite ne teste pas l’écran de connexion lui-même.

## Couverture

Les mêmes cinq scénarios utilisent le vrai formulaire `Publish` et sa modale
sur Chromium ordinateur (1440 × 900), petit téléphone (320 × 568) et téléphone
paysage (568 × 320). L’entrée se fait par le bouton **Créer** après connexion :

- bouton d’image IA visible et cliquable après défilement normal du formulaire,
  sans débordement horizontal;
- modale contenue dans le viewport, fermeture et actions visibles et cliquables,
  contenu et aperçu accessibles par défilement interne;
- réponse Pollinations déterministe utilisant le constructeur d’URL réel, image
  décodable fournie par le navigateur de test sans contacter le service;
- aperçu sans modification du média, confirmation seule associant l’URL au
  brouillon, sans import local;
- média photo ou vidéo conservé après annulation et remplacé seulement après
  confirmation, avec avertissement explicite et passage en Photo;
- texte et hashtags saisis préservés dans chaque parcours;
- refus 429 lisible, sans nouvelle tentative automatique ni import;
- navigation clavier, fermeture Échap, restitution du focus et du défilement;
- aucune publication ni sauvegarde automatique, même après confirmation.

Les interceptions sont installées dans chaque contexte **avant** navigation :
génération et lecture des images sont contrôlées; toute autre mutation
`/api/` est bloquée et fait échouer le scénario. Ni `/api/me` ni Clerk ne sont
simulés. Le flux d’accueil est contrôlé vide pour ne pas enregistrer de vues sur
les vidéos existantes avant d’ouvrir le formulaire.
Aucun appel payant Google, aucun fichier importé ni publication réelle.
Les tests serveur existants restent responsables des droits d’accès, de la base,
de l’encodage de l’URL et de son enregistrement réel. Les tests navigateur
vérifient l’interface sur leurs réponses contrôlées, pas la disponibilité de
Pollinations.

Le plan initial visait Google et un import multipart. Pendant l’intégration,
le projet principal est passé à Pollinations à la demande de l’utilisateur :
ces tests suivent ce nouveau parcours, sans restaurer Google ni l’import local.

Rapport et captures d’échec : `generated-artifacts/publish-browser/`.
Pas de traces réseau contenant des cookies de session.

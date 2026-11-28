---
name: Missions IA réelles et rendu vidéo local
description: Les nouvelles missions Command Center doivent appeler un fournisseur réel; distinguer le rendu vidéo local d’une génération IA
---

L’utilisateur a demandé de remplacer les succès simulés par de vraies exécutions IA. Les nouvelles missions Command Center doivent appeler DeepSeek/Gemini ou signaler clairement l’indisponibilité; ne jamais fabriquer un succès. Les anciens résultats de test restent conservés et étiquetés comme non réels.

**Why:** l’utilisateur veut un produit réel et non des démos, tout en conservant ses données existantes.

**How to apply:** toute mission nouvelle doit utiliser un fournisseur configuré et respecter les limites, les rôles et la propriété. Les approbations historiques `local_test` ne doivent jamais devenir une exécution réussie.

Les Reels réalisés avec Canvas sont des fichiers réellement rendus localement, pas une génération par modèle vidéo. Ne pas les présenter comme une génération IA; garder un visuel de secours lisible et une bande-son libre de droits dans le rendu.

**Why:** l’utilisateur a demandé des Reels qui restent lisibles et audibles quand les services d’image sont indisponibles.

**How to apply:** distinguer dans l’interface le montage local des fonctions d’image/vidéo réellement génératives; ne dépendre d’aucune clé facultative pour afficher le rendu local.

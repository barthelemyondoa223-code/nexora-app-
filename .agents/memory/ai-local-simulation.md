---
name: Simulation IA locale explicite
description: Exception demandée aux réponses exclusivement réelles pour tester le Command Center sans crédits
---

L’utilisateur souhaite pouvoir simuler explicitement une mission locale dans le Command Center lorsque xAI est indisponible (403 ou crédits), pour vérifier missions, journaux et approbations sans dépense.

**Why:** il a demandé un parcours de test utilisable malgré le blocage du fournisseur. Cela ne signifie pas qu’une simulation doit passer pour une véritable exécution IA.

**How to apply:** conserver un avertissement clair sur xAI, étiqueter les sorties locales et les persister séparément des exécutions réelles. Ne jamais convertir silencieusement un échec xAI en faux succès. Garder la séparation Admin/paliers et la propriété des données.

Pour l’espace vidéo, le parcours de test doit rester sans appel xAI, y compris les vérifications de modèles du Command Center local.

**Why:** l’utilisateur a demandé de conserver une simulation vidéo locale « sans appel xAI ni crédit payant ».

**How to apply:** indiquer un état fournisseur non vérifié plutôt que d’appeler xAI en arrière-plan ou de prétendre qu’un ancien blocage de crédits a disparu.

**Rule:** Les Reels générés doivent toujours garder un visuel local lisible et une bande-son originale libre de droits; ne pas les rendre dépendants de Pollinations.

**Why:** l’utilisateur a demandé qu’une saturation d’API d’image ne laisse jamais une vidéo vide et que les Reels ne restent pas silencieux.

**How to apply:** conserver le dégradé animé avec le texte du script comme visuel de secours permanent et intégrer la musique locale dans la vidéo générée.

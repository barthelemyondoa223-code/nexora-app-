---
name: Simulation IA locale explicite
description: Exception demandée aux réponses exclusivement réelles pour tester le Command Center sans crédits
---

L’utilisateur souhaite pouvoir simuler explicitement une mission locale dans le Command Center lorsque xAI est indisponible (403 ou crédits), pour vérifier missions, journaux et approbations sans dépense.

**Why:** il a demandé un parcours de test utilisable malgré le blocage du fournisseur. Cela ne signifie pas qu’une simulation doit passer pour une véritable exécution IA.

**How to apply:** conserver un avertissement clair sur xAI, étiqueter les sorties locales et les persister séparément des exécutions réelles. Ne jamais convertir silencieusement un échec xAI en faux succès. Garder la séparation Admin/paliers et la propriété des données.

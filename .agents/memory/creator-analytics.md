---
name: Données de Creator Studio
description: Règles de fiabilité pour les statistiques, tendances d’abonnés et revenus du profil Creator.
---

Les publications et statistiques Creator doivent provenir des données réelles de PostgreSQL. Ne crée pas de données d’exemple, d’historique reconstitué ni de revenus fictifs. Une tendance d’abonnés commence au premier relevé réel; les variations antérieures ne sont pas connues.

**Why:** l’utilisateur a explicitement demandé des données réelles et l’absence de fausses statistiques.

**How to apply:** afficher un état neutre tant qu’aucune donnée réelle n’est disponible, préciser la date de début d’un historique, et n’afficher des revenus qu’après connexion d’une source de monétisation réelle.

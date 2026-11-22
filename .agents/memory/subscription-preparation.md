---
name: Préparation des abonnements
description: Périmètre demandé par l’utilisateur pour les abonnements sans paiement et validation des contrôles d’accès
---

La préparation des abonnements doit clarifier les paliers, avantages, accès et états en base/UI sans connecter ni configurer Stripe ou Whop et sans bloquer l’application sur le paiement.

**Why:** l’utilisateur l’a demandé explicitement. Une proposition antérieure de paiements et portefeuille ne constitue pas une autorisation de connecter un prestataire pendant cette préparation.

**How to apply:** conserver ce périmètre jusqu’à une demande explicite d’activation des paiements. Les offres préparatoires ne doivent pas octroyer de rôle vendeur/admin.

L’utilisateur a défini l’accès complet au Command Center comme un avantage Business Studio, tout en maintenant qu’aucun palier ne donne automatiquement un rôle administrateur sans validation.

**Why:** le bénéfice commercial et le rôle administrateur ne doivent pas être confondus.

**How to apply:** lors d’une activation ultérieure des avantages, prévoir un droit spécifique au Command Center plutôt que promouvoir automatiquement un abonné en administrateur. Les contrôles actuels restent inchangés pendant la préparation.

L’utilisateur considère les contrôles vendeur/admin côté code comme validés pour l’instant et effectuera lui-même les tests interactifs avec ses comptes.

**Why:** l’utilisateur a accepté cette répartition des vérifications.

**How to apply:** ne pas bloquer les améliorations des abonnements en attendant ces tests; ne pas prétendre les avoir exécutés.

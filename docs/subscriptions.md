# Abonnements NEXORA SOCIAL — droits de test internes

## Catalogue USD

| Offre | Prix mensuel | Prix annuel | Avantages |
| --- | --- | --- | --- |
| Basic / Découverte | 0 $ | — | Visionnage illimité, achats boutique, profil standard |
| Créateur Pro | 9,99 $ | 95 $ | Boutique vendeur, publication illimitée, agents Creator et Support, badge de palier |
| Business Studio | 24,99 $ | 239 $ | Tout Créateur Pro, Command Center personnel, tous les agents, priorité dans le catalogue Nexora |

Les commissions réduites restent annoncées mais non appliquées : aucun prélèvement de commission n’existe pour le catalogue vendeur Nexora, et aucun taux de réduction n’a été défini. Les paiements Shopify existants restent indépendants.

## Sélecteur interne

Dans **Paramètres → Abonnement / test interne**, chaque utilisateur authentifié de l’aperçu peut modifier **uniquement son propre palier de test**. Aucun identifiant de compte cible ni rôle n’est accepté.

- Le palier de test est enregistré séparément du palier facturé. Il ne modifie ni l’état de paiement, ni les dates, ni le rôle.
- Les changements sont transactionnels et journalisés avec leur compte, ancien palier, nouveau palier et date.
- Les droits sont recalculés côté serveur à chaque requête protégée. Le navigateur reçoit les mêmes droits pour afficher les liens.
- Le sélecteur et les droits de test sont actifs uniquement hors `NODE_ENV=production`. En production, le sélecteur renvoie 404 et les paliers de test stockés sont ignorés.
- Le déploiement normal utilise `npm start`, qui fixe `NODE_ENV=production`. Ne pas utiliser la commande de développement pour publier.
- Aucun Stripe, Whop, essai automatique, débit, carte bancaire ni faux paiement n’est configuré.
- Aucun abonnement ne donne automatiquement un rôle administrateur. Les administrateurs validés conservent leurs droits indépendants.

## Accès effectifs

| Fonction | Basic | Créateur Pro | Business Studio |
| --- | --- | --- | --- |
| Social / boutique / profil | Oui | Oui | Oui |
| Publications sans quota de palier | Oui, accès existant préservé | Oui | Oui |
| Boutique Nexora personnelle et produits | Non | Oui | Oui |
| Agents Creator et Support | Non | Oui | Oui |
| Tous les agents avancés | Non | Non | Oui |
| Command Center personnel | Non | Non | Oui |
| Administration globale | Uniquement rôle admin validé | Uniquement rôle admin validé | Uniquement rôle admin validé |

Les rôles vendeur/admin accordés indépendamment de l’abonnement sont conservés au retour à Basic. Le contenu n’est pas supprimé par une baisse de palier : les boutiques et produits restent en base, mais ceux d’un membre Basic ne sont plus visibles dans le catalogue ni modifiables sans les droits vendeur. Les missions, décisions et journaux restent également conservés.

## Boutique réelle et séparation Shopify

Le Studio Vendeur permet d’ouvrir une boutique Nexora, puis de créer, modifier, publier/dépublier et supprimer ses produits en USD. Les données sont persistées dans PostgreSQL et chaque écriture est limitée au propriétaire de la boutique. La suppression d’un produit demande une confirmation.

Les produits publiés apparaissent dans la boutique avec description, prix, stock et bouton de contact ouvrant une conversation réelle. Les vendeurs Business Studio sont classés avant les autres. **Ce catalogue ne traite pas de paiement en ligne.**

Les tableaux de bord et données Shopify du projet restent réservés aux rôles vendeur/admin déjà autorisés; un abonnement seul ne les expose pas. L’agent Commerce Business peut lire son propre catalogue Nexora, sans les produits privés ou commandes d’un autre compte.

## IA et Command Center

Les appels vont réellement à xAI via le connecteur sécurisé. Les crédits et la disponibilité du fournisseur restent indispensables. Un refus du fournisseur remonte comme une erreur; aucune réponse simulée n’est générée.

- Le chat propose Creator/Support pour Créateur Pro et tous les agents pour Business.
- Le serveur refuse un agent avancé sans les droits Business.
- Le Command Center permet de créer des missions, consulter les résultats et journaux, mettre ses agents en pause et décider de ses validations.
- Les missions, validations et consommations sont filtrées par propriétaire.
- Les outils Commerce ne lisent que le catalogue du compte, ou le Shopify du projet sur autorisation explicite d’un rôle déjà habilité.
- Les actions sensibles/externalisées restent soumises aux protections existantes. Une validation n’invente pas un outil d’écriture absent.
- Les limites anti-abus de l’IA et validations des publications restent actives; « illimité » concerne le nombre de publications, pas la consommation IA.

## Vérifications côté code

`npx tsx --test server/subscriptions*.test.ts` vérifie les tarifs, droits, absence d’escalade administrateur, désactivation en production, changements de palier et isolation des boutiques. Le test d’intégration utilise un serveur isolé, deux profils synthétiques en base de développement puis les supprime; il ne modifie pas l’authentification de l’application et ne contacte pas xAI.

Les tests interactifs avec les comptes réels restent confiés à l’utilisateur.

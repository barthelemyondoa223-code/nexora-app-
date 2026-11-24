# Parcours de commerce Sandbox

## Ce que le mode fait

Dans l’aperçu de développement, les utilisateurs authentifiés peuvent tester les achats et abonnements avec NexWallet. Les montants sont des crédits fictifs, stockés et journalisés dans PostgreSQL. Aucun numéro de carte n’est demandé; la Sandbox ne contacte ni Shopify Checkout, ni Stripe, ni Whop, ni xAI.

- Les recharges disponibles sont fixes : 10, 25 ou 50 $ USD, avec un plafond de 200 $ fictifs par compte et par jour.
- Les prix et disponibilités sont recalculés côté serveur depuis le catalogue connecté Shopify ou les produits Nexora publiés. Le navigateur ne peut pas imposer le prix.
- Une commande Sandbox conserve les lignes et le prix au moment du test, puis débite le solde fictif. Elle ne réserve pas le stock, ne crée aucune commande Shopify, n’envoie aucun colis et ne déclenche pas de retrait.
- Un abonnement Sandbox Créateur Pro ou Business Studio débite les crédits au tarif mensuel ou annuel affiché et active les droits en développement. Annuler arrête les droits immédiatement, sans remboursement fictif.
- Ces abonnements et crédits sont ignorés en production. Ils ne modifient jamais le rôle vendeur ou administrateur.
- La caisse Shopify réelle reste bloquée dans l’aperçu de développement. En production, le paiement Shopify reste hébergé et géré par Shopify.
- Le simulateur IA local reste indépendant de cette Sandbox et n’appelle pas xAI.

## Essai manuel

1. Ouvrir **Paramètres → Abonnements** avec un compte connecté et sélectionner un palier de test. Ce sélecteur donne les droits immédiatement, sans débit.
2. Ouvrir **NexWallet → Ajouter des crédits de test** et ajouter 10, 25 ou 50 $ fictifs.
3. Pour tester un achat, ouvrir une vidéo avec un lien produit ou la boutique, ajouter un article disponible au panier, puis choisir **Confirmer commande Sandbox**. Le serveur revalide le produit et son prix; le reçu et le débit apparaissent dans NexWallet.
4. Pour tester un abonnement payé simulé, sélectionner la période et le palier, puis lancer le débit Sandbox. Les droits et l’état apparaissent dans **Abonnements**. L’annulation les retire tout de suite.
5. Le sélecteur de palier interne est désactivé tant qu’un abonnement Sandbox est actif. Annuler cet abonnement avant de basculer avec le sélecteur.

Le catalogue Shopify observé en développement était vide lors de l’implémentation. Aucun produit d’exemple ni « Iphon 18 » fictif n’a été ajouté. Publier un produit réel dans Shopify ou un produit Nexora autorisé pour tester une commande.

## Fournisseur de paiement réel ultérieur

Aucun fournisseur de paiement pour les abonnements Nexora n’est configuré. Le Shopify connecté gère déjà sa propre boutique; sa connexion Replit est gérée par le connecteur et aucune clé Shopify ne doit être copiée dans le code.

Si vous choisissez Stripe plus tard, l’intégration serveur nécessitera typiquement `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET` dans **Replit Secrets**, ainsi que `VITE_STRIPE_PUBLISHABLE_KEY` côté client (clé publique uniquement). Ces noms sont informatifs : aucune de ces variables n’est actuellement lue ou requise par NEXORA SOCIAL. Il faudra ensuite intégrer et valider les webhooks, l’état des abonnements et les règles de remboursement avant d’activer le paiement réel.

Si vous choisissez Whop, connectez d’abord son intégration/compte dans Replit et suivez les identifiants et webhooks demandés par le fournisseur; aucun nom de variable générique n’est présumé ici. Ne placez jamais de clé secrète dans le dépôt, le navigateur ou un message.

## Vérifications automatisées

`npx tsx --test server/sandboxCommerce.test.ts` vérifie les plafonds et montants, l’idempotence, le calcul des prix depuis PostgreSQL, les commandes et débits persistés, les droits Business Studio, l’annulation, l’absence de modification du stock et du rôle admin, et l’absence de requête externe/xAI.

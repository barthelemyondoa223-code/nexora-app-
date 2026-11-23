export function isSensitiveAction(text: string) {
  return /\b(publication|publier|poster|envoyer|supprimer|effacer|bannir|payer|virement|rembourser|modifier|changer|éditer|désactiver|créer\s+(?:une|un)\s+(?:commande|campagne|produit)|lancer\s+(?:une|un)\s+campagne|acheter)\b/i.test(text);
}

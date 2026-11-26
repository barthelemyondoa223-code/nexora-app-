import type { Country } from '@/types';

export const countries: Country[] = [
  { code: 'CI', name: 'Ivory Coast', nameFr: 'Côte d’Ivoire', currency: 'XOF', currencySymbol: 'FCFA', flag: '🇨🇮' },
  { code: 'SN', name: 'Senegal', nameFr: 'Sénégal', currency: 'XOF', currencySymbol: 'FCFA', flag: '🇸🇳' },
  { code: 'CM', name: 'Cameroon', nameFr: 'Cameroun', currency: 'XAF', currencySymbol: 'FCFA', flag: '🇨🇲' },
  { code: 'FR', name: 'France', nameFr: 'France', currency: 'EUR', currencySymbol: '€', flag: '🇫🇷' },
  { code: 'US', name: 'United States', nameFr: 'États-Unis', currency: 'USD', currencySymbol: '$', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', nameFr: 'Royaume-Uni', currency: 'GBP', currencySymbol: '£', flag: '🇬🇧' },
  { code: 'NG', name: 'Nigeria', nameFr: 'Nigeria', currency: 'NGN', currencySymbol: '₦', flag: '🇳🇬' },
  { code: 'GH', name: 'Ghana', nameFr: 'Ghana', currency: 'GHS', currencySymbol: 'GH₵', flag: '🇬🇭' },
];

export const categories = [
  'Mode', 'Tech', 'Beauté', 'Alimentation', 'Chaussures', 'Accessoires', 'Maison', 'Décoration', 'Santé',
];

export const formatNumber = (value: number): string => (
  new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
);

export const formatPrice = (price: number, currency = 'USD'): string => {
  if (currency === 'XAF' || currency === 'XOF') {
    return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(price)} FCFA`;
  }
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(price);
  } catch {
    return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(price)} ${currency}`;
  }
};

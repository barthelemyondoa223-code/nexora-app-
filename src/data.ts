import type {
  User, VideoPost, Product, Shop, Conversation, Message, NotificationItem,
  Transaction, SubscriptionPlan, Country, Order, Review, AdminStat, AdminUser, Report
} from '@/types';

export const currentUser: User = {
  id: 'u_me',
  username: 'vous',
  displayName: 'Alex Youbi',
  avatar: 'https://i.pravatar.cc/300?img=12',
  bio: 'Créateur de contenu & vendeur international ✨',
  country: 'Côte d\'Ivoire',
  countryCode: 'CI',
  followers: 12847,
  following: 342,
  isVerified: true,
  isFollowing: false,
  isCreator: true,
  isSeller: true,
  isAdmin: true,
  subscriptionTier: 'vip',
};

export const countries: Country[] = [
  { code: 'CI', name: 'Ivory Coast', nameFr: 'Côte d\'Ivoire', currency: 'USD', currencySymbol: '$', paymentMethods: ['MTN Mobile Money', 'Orange Money', 'Visa'], flag: '🇨🇮' },
  { code: 'SN', name: 'Senegal', nameFr: 'Sénégal', currency: 'USD', currencySymbol: '$', paymentMethods: ['Orange Money', 'Wave', 'Visa'], flag: '🇸🇳' },
  { code: 'CM', name: 'Cameroon', nameFr: 'Cameroun', currency: 'USD', currencySymbol: '$', paymentMethods: ['MTN Mobile Money', 'Orange Money'], flag: '🇨🇲' },
  { code: 'FR', name: 'France', nameFr: 'France', currency: 'USD', currencySymbol: '$', paymentMethods: ['PayPal', 'Visa', 'Mastercard', 'Virement'], flag: '🇫🇷' },
  { code: 'US', name: 'United States', nameFr: 'États-Unis', currency: 'USD', currencySymbol: '$', paymentMethods: ['PayPal', 'Visa', 'Mastercard'], flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', nameFr: 'Royaume-Uni', currency: 'USD', currencySymbol: '$', paymentMethods: ['PayPal', 'Visa', 'Mastercard'], flag: '🇬🇧' },
  { code: 'NG', name: 'Nigeria', nameFr: 'Nigeria', currency: 'USD', currencySymbol: '$', paymentMethods: ['Paystack', 'Flutterwave', 'Visa'], flag: '🇳🇬' },
  { code: 'GH', name: 'Ghana', nameFr: 'Ghana', currency: 'USD', currencySymbol: '$', paymentMethods: ['MTN Mobile Money', 'Visa'], flag: '🇬🇭' },
];

export const users: User[] = [
  currentUser,
  { id: 'u1', username: 'amara_style', displayName: 'Amara Diallo', avatar: 'https://i.pravatar.cc/300?img=45', bio: 'Mode africaine & lifestyle', country: 'Sénégal', countryCode: 'SN', followers: 245000, following: 180, isVerified: true, isFollowing: true, isCreator: true, isSeller: true, isAdmin: false, subscriptionTier: 'vip' },
  { id: 'u2', username: 'tech_with_kwame', displayName: 'Kwame Mensah', avatar: 'https://i.pravatar.cc/300?img=33', bio: 'Tech reviewer & gadget lover', country: 'Ghana', countryCode: 'GH', followers: 89000, following: 240, isVerified: true, isFollowing: false, isCreator: true, isSeller: true, isAdmin: false, subscriptionTier: 'pro' },
  { id: 'u3', username: 'fatou_beauty', displayName: 'Fatou Sow', avatar: 'https://i.pravatar.cc/300?img=47', bio: 'Cosmétiques naturels 🌿', country: 'Côte d\'Ivoire', countryCode: 'CI', followers: 156000, following: 95, isVerified: true, isFollowing: true, isCreator: true, isSeller: true, isAdmin: false, subscriptionTier: 'vip' },
  { id: 'u4', username: 'marco_fitness', displayName: 'Marco Rossi', avatar: 'https://i.pravatar.cc/300?img=15', bio: 'Coach sportif international', country: 'France', countryCode: 'FR', followers: 320000, following: 120, isVerified: true, isFollowing: false, isCreator: true, isSeller: false, isAdmin: false, subscriptionTier: 'premium' },
  { id: 'u5', username: 'grace_cooks', displayName: 'Grace Okoro', avatar: 'https://i.pravatar.cc/300?img=48', bio: 'Cuisine africaine & internationale', country: 'Nigeria', countryCode: 'NG', followers: 410000, following: 210, isVerified: true, isFollowing: false, isCreator: true, isSeller: true, isAdmin: false, subscriptionTier: 'vip' },
  { id: 'u6', username: 'luna_travel', displayName: 'Luna Martinez', avatar: 'https://i.pravatar.cc/300?img=44', bio: 'Voyageuse & créatrice de contenu', country: 'France', countryCode: 'FR', followers: 178000, following: 340, isVerified: false, isFollowing: false, isCreator: true, isSeller: false, isAdmin: false, subscriptionTier: 'premium' },
  { id: 'u7', username: 'kojo_sneakers', displayName: 'Kojo Asante', avatar: 'https://i.pravatar.cc/300?img=53', bio: 'Sneakerhead & reseller', country: 'Ghana', countryCode: 'GH', followers: 67000, following: 80, isVerified: false, isFollowing: false, isCreator: true, isSeller: true, isAdmin: false, subscriptionTier: 'pro' },
  { id: 'u8', username: 'sophie_home', displayName: 'Sophie Laurent', avatar: 'https://i.pravatar.cc/300?img=49', bio: 'Décoration & accessoires maison', country: 'France', countryCode: 'FR', followers: 92000, following: 150, isVerified: true, isFollowing: false, isCreator: true, isSeller: true, isAdmin: false, subscriptionTier: 'pro' },
];

export const shops: Shop[] = [
  { id: 's1', name: 'Amara Fashion', avatar: 'https://i.pravatar.cc/300?img=45', banner: 'https://picsum.photos/seed/b1/600/200', description: 'Mode africaine contemporaine & accessoires', country: 'Sénégal', followers: 24500, rating: 4.8, productCount: 86, salesCount: 3400, isVerified: true, isFollowing: true, categories: ['Mode', 'Accessoires'] },
  { id: 's2', name: 'TechZone GH', avatar: 'https://i.pravatar.cc/300?img=33', banner: 'https://picsum.photos/seed/b2/600/200', description: 'Gadgets & accessoires tech au meilleur prix', country: 'Ghana', followers: 12000, rating: 4.6, productCount: 124, salesCount: 8900, isVerified: true, isFollowing: false, categories: ['Tech', 'Accessoires'] },
  { id: 's3', name: 'Fatou Beauty', avatar: 'https://i.pravatar.cc/300?img=47', banner: 'https://picsum.photos/seed/b3/600/200', description: 'Cosmétiques naturels & soins de la peau', country: 'Côte d\'Ivoire', followers: 31000, rating: 4.9, productCount: 54, salesCount: 5600, isVerified: true, isFollowing: true, categories: ['Beauté', 'Santé'] },
  { id: 's4', name: 'Grace Foods', avatar: 'https://i.pravatar.cc/300?img=48', banner: 'https://picsum.photos/seed/b4/600/200', description: 'Épices, sauces & produits alimentaires africains', country: 'Nigeria', followers: 42000, rating: 4.7, productCount: 38, salesCount: 12000, isVerified: true, isFollowing: false, categories: ['Alimentation'] },
  { id: 's5', name: 'Kojo Kicks', avatar: 'https://i.pravatar.cc/300?img=53', banner: 'https://picsum.photos/seed/b5/600/200', description: 'Sneakers authentiques importées', country: 'Ghana', followers: 8000, rating: 4.5, productCount: 92, salesCount: 2100, isVerified: false, isFollowing: false, categories: ['Mode', 'Chaussures'] },
  { id: 's6', name: 'Maison Sophie', avatar: 'https://i.pravatar.cc/300?img=49', banner: 'https://picsum.photos/seed/b6/600/200', description: 'Décoration & accessoires pour la maison', country: 'France', followers: 15000, rating: 4.8, productCount: 67, salesCount: 1800, isVerified: true, isFollowing: false, categories: ['Maison', 'Décoration'] },
];

export const products: Product[] = [
  { id: 'p1', name: 'Robe Wax Premium Édition Limitée', description: 'Robe en tissu wax authentique, coupe ajustée, faite main par nos artisans. Disponible en plusieurs tailles.', price: 39.99, oldPrice: 54.99, currency: 'USD', images: ['https://picsum.photos/seed/p1a/600/600', 'https://picsum.photos/seed/p1b/600/600', 'https://picsum.photos/seed/p1c/600/600'], category: 'Mode', shopId: 's1', shopName: 'Amara Fashion', shopAvatar: 'https://i.pravatar.cc/300?img=45', shopVerified: true, rating: 4.9, reviewsCount: 234, stock: 15, sold: 870, tags: ['wax', 'mode', 'africain', 'robe'], country: 'Sénégal', liked: false },
  { id: 'p2', name: 'Écouteurs Bluetooth Pro Max', description: 'Son haute qualité, réduction de bruit active, 30h d\'autonomie. Compatible iOS & Android.', price: 72.99, oldPrice: 96.99, currency: 'USD', images: ['https://picsum.photos/seed/p2a/600/600', 'https://picsum.photos/seed/p2b/600/600'], videoUrl: 'https://example.com/vid', category: 'Tech', shopId: 's2', shopName: 'TechZone GH', shopAvatar: 'https://i.pravatar.cc/300?img=33', shopVerified: true, rating: 4.6, reviewsCount: 540, stock: 50, sold: 3200, tags: ['tech', 'audio', 'bluetooth'], country: 'Ghana', liked: true },
  { id: 'p3', name: 'Sérum Naturel Karité & Vitamine C', description: 'Sérum visage bio à base de karité et vitamine C. Hydrate, éclaircit et rajeunit la peau.', price: 19.99, currency: 'USD', images: ['https://picsum.photos/seed/p3a/600/600', 'https://picsum.photos/seed/p3b/600/600'], category: 'Beauté', shopId: 's3', shopName: 'Fatou Beauty', shopAvatar: 'https://i.pravatar.cc/300?img=47', shopVerified: true, rating: 4.9, reviewsCount: 890, stock: 200, sold: 5600, tags: ['beauté', 'bio', 'karité', 'soin'], country: 'Côte d\'Ivoire', liked: false },
  { id: 'p4', name: 'Sauce Piquante Naija Spécial 500ml', description: 'Sauce piquante artisanale, recette traditionnelle nigériane. Idéale pour tous vos plats.', price: 7.99, currency: 'USD', images: ['https://picsum.photos/seed/p4a/600/600'], category: 'Alimentation', shopId: 's4', shopName: 'Grace Foods', shopAvatar: 'https://i.pravatar.cc/300?img=48', shopVerified: true, rating: 4.7, reviewsCount: 1200, stock: 500, sold: 12000, tags: ['sauce', 'naija', 'épice', 'food'], country: 'Nigeria', liked: false },
  { id: 'p5', name: 'Sneakers Air Jordan 1 Retro', description: 'Édition collector, taille 42, état neuf. Importation directe des États-Unis.', price: 189.99, oldPrice: 239.99, currency: 'USD', images: ['https://picsum.photos/seed/p5a/600/600', 'https://picsum.photos/seed/p5b/600/600', 'https://picsum.photos/seed/p5c/600/600'], category: 'Chaussures', shopId: 's5', shopName: 'Kojo Kicks', shopAvatar: 'https://i.pravatar.cc/300?img=53', shopVerified: false, rating: 4.5, reviewsCount: 78, stock: 3, sold: 120, tags: ['sneakers', 'jordan', 'mode'], country: 'Ghana', liked: false },
  { id: 'p6', name: 'Lampes LED Design Minimaliste', description: 'Lampe de bureau LED design, 3 modes d\'éclairage, USB rechargeable.', price: 29.99, currency: 'USD', images: ['https://picsum.photos/seed/p6a/600/600', 'https://picsum.photos/seed/p6b/600/600'], category: 'Maison', shopId: 's6', shopName: 'Maison Sophie', shopAvatar: 'https://i.pravatar.cc/300?img=49', shopVerified: true, rating: 4.8, reviewsCount: 156, stock: 30, sold: 450, tags: ['maison', 'led', 'design', 'déco'], country: 'France', liked: true },
  { id: 'p7', name: 'Sac à Main Cuir Artisanal', description: 'Sac à main en cuir véritable, fabrication artisanale. Design unique et élégant.', price: 54.99, oldPrice: 79.99, currency: 'USD', images: ['https://picsum.photos/seed/p7a/600/600', 'https://picsum.photos/seed/p7b/600/600'], category: 'Accessoires', shopId: 's1', shopName: 'Amara Fashion', shopAvatar: 'https://i.pravatar.cc/300?img=45', shopVerified: true, rating: 4.8, reviewsCount: 320, stock: 8, sold: 670, tags: ['sac', 'cuir', 'mode', 'accessoire'], country: 'Sénégal', liked: false },
  { id: 'p8', name: 'Montre Connectée Sport Pro', description: 'Montre intelligente: rythme cardiaque, GPS, étanche, 20 jours d\'autonomie.', price: 89.99, oldPrice: 119.99, currency: 'USD', images: ['https://picsum.photos/seed/p8a/600/600', 'https://picsum.photos/seed/p8b/600/600'], category: 'Tech', shopId: 's2', shopName: 'TechZone GH', shopAvatar: 'https://i.pravatar.cc/300?img=33', shopVerified: true, rating: 4.5, reviewsCount: 670, stock: 25, sold: 2100, tags: ['tech', 'montre', 'sport', 'connectée'], country: 'Ghana', liked: false },
  { id: 'p9', name: 'Crème Hydratante Karité Bio 200ml', description: 'Crème visage et corps au karité bio. Nourrit en profondeur, sans paraben.', price: 12.99, currency: 'USD', images: ['https://picsum.photos/seed/p9a/600/600'], category: 'Beauté', shopId: 's3', shopName: 'Fatou Beauty', shopAvatar: 'https://i.pravatar.cc/300?img=47', shopVerified: true, rating: 4.9, reviewsCount: 2100, stock: 300, sold: 8900, tags: ['beauté', 'bio', 'karité', 'hydratant'], country: 'Côte d\'Ivoire', liked: false },
  { id: 'p10', name: 'Vase Décoratif Céramique Artisanale', description: 'Vase en céramique fait main, design unique. Parfait pour votre intérieur.', price: 34.99, currency: 'USD', images: ['https://picsum.photos/seed/p10a/600/600', 'https://picsum.photos/seed/p10b/600/600'], category: 'Maison', shopId: 's6', shopName: 'Maison Sophie', shopAvatar: 'https://i.pravatar.cc/300?img=49', shopVerified: true, rating: 4.7, reviewsCount: 89, stock: 12, sold: 230, tags: ['maison', 'déco', 'céramique', 'vase'], country: 'France', liked: false },
  { id: 'p11', name: 'Ensemble Wax Homme 2 Pièces', description: 'Ensemble complet en wax: chemise et pantalon. Style afro-chic moderne.', price: 49.99, oldPrice: 64.99, currency: 'USD', images: ['https://picsum.photos/seed/p11a/600/600', 'https://picsum.photos/seed/p11b/600/600'], category: 'Mode', shopId: 's1', shopName: 'Amara Fashion', shopAvatar: 'https://i.pravatar.cc/300?img=45', shopVerified: true, rating: 4.7, reviewsCount: 180, stock: 20, sold: 540, tags: ['wax', 'homme', 'mode', 'africain'], country: 'Sénégal', liked: false },
  { id: 'p12', name: 'Power Bank 30000mAh Fast Charge', description: 'Batterie externe haute capacité, charge rapide USB-C, 3 ports.', price: 44.99, oldPrice: 59.99, currency: 'USD', images: ['https://picsum.photos/seed/p12a/600/600'], category: 'Tech', shopId: 's2', shopName: 'TechZone GH', shopAvatar: 'https://i.pravatar.cc/300?img=33', shopVerified: true, rating: 4.4, reviewsCount: 430, stock: 80, sold: 4500, tags: ['tech', 'powerbank', 'charge'], country: 'Ghana', liked: false },
];

export const videoPosts: VideoPost[] = [
  {
    id: 'v1', userId: 'u1', username: 'amara_style', displayName: 'Amara Diallo', avatar: 'https://i.pravatar.cc/300?img=45', isVerified: true,
    videoUrl: '', posterUrl: 'https://picsum.photos/seed/v1/600/1200',
    caption: 'Nouvelle collection Wax Premium disponible maintenant! 🔥 Robe faite main, édition limitée.',
    hashtags: ['mode', 'wax', 'africain', 'fashion', 'nouvellecollection'],
    likes: 45200, shares: 1200, saves: 3400, views: 230000, music: 'Afrobeats Mix 2026 - DJ Mix',
    country: 'Sénégal',
    products: [{ id: 'p1', name: 'Robe Wax Premium', price: 39.99, currency: 'USD', image: 'https://picsum.photos/seed/p1a/200/200', shopName: 'Amara Fashion' }],
    comments: [
      { id: 'c1', userId: 'u3', username: 'fatou_beauty', avatar: 'https://i.pravatar.cc/300?img=47', text: 'Magnifique! Je veux celle-là 😍', likes: 340, createdAt: '2h' },
      { id: 'c2', userId: 'u5', username: 'grace_cooks', avatar: 'https://i.pravatar.cc/300?img=48', text: 'La qualité est au rendez-vous 👌', likes: 120, createdAt: '5h' },
    ],
  },
  {
    id: 'v2', userId: 'u2', username: 'tech_with_kwame', displayName: 'Kwame Mensah', avatar: 'https://i.pravatar.cc/300?img=33', isVerified: true,
    videoUrl: '', posterUrl: 'https://picsum.photos/seed/v2/600/1200',
    caption: 'Test complet des nouveaux écouteurs Pro Max! Le son est incroyable 🎧',
    hashtags: ['tech', 'review', 'audio', 'gadgets', 'unboxing'],
    likes: 28900, shares: 800, saves: 2100, views: 156000, music: 'Electronic Beats - Lo-Fi',
    country: 'Ghana',
    products: [{ id: 'p2', name: 'Écouteurs Bluetooth Pro Max', price: 72.99, currency: 'USD', image: 'https://picsum.photos/seed/p2a/200/200', shopName: 'TechZone GH' }],
    comments: [
      { id: 'c3', userId: 'u7', username: 'kojo_sneakers', avatar: 'https://i.pravatar.cc/300?img=53', text: 'Best tech reviewer in Africa 🔥', likes: 230, createdAt: '1h' },
    ],
  },
  {
    id: 'v3', userId: 'u3', username: 'fatou_beauty', displayName: 'Fatou Sow', avatar: 'https://i.pravatar.cc/300?img=47', isVerified: true,
    videoUrl: '', posterUrl: 'https://picsum.photos/seed/v3/600/1200',
    caption: 'Routine skincare du matin avec mon sérum karité & vitamine C ✨ Résultats en 2 semaines!',
    hashtags: ['beauté', 'skincare', 'karité', 'bio', 'routine'],
    likes: 67000, shares: 3400, saves: 12000, views: 450000, music: 'Calm Piano - Ambient',
    country: 'Côte d\'Ivoire',
    products: [{ id: 'p3', name: 'Sérum Karité & Vitamine C', price: 19.99, currency: 'USD', image: 'https://picsum.photos/seed/p3a/200/200', shopName: 'Fatou Beauty' }],
    comments: [
      { id: 'c4', userId: 'u1', username: 'amara_style', avatar: 'https://i.pravatar.cc/300?img=45', text: 'Ma peau a changé grâce à ce sérum 🙏', likes: 560, createdAt: '30min' },
      { id: 'c5', userId: 'u6', username: 'luna_travel', avatar: 'https://i.pravatar.cc/300?img=44', text: 'Where can I order from France?', likes: 45, createdAt: '3h' },
    ],
  },
  {
    id: 'v4', userId: 'u5', username: 'grace_cooks', displayName: 'Grace Okoro', avatar: 'https://i.pravatar.cc/300?img=48', isVerified: true,
    videoUrl: '', posterUrl: 'https://picsum.photos/seed/v4/600/1200',
    caption: 'Recette du jour: Jollof Rice épicé avec ma sauce signature! 🌶️ Disponible en boutique',
    hashtags: ['cuisine', 'naija', 'jollof', 'recette', 'food'],
    likes: 89000, shares: 5600, saves: 23000, views: 670000, music: 'Afrobeat Cooking - Original',
    country: 'Nigeria',
    products: [{ id: 'p4', name: 'Sauce Piquante Naija Spécial', price: 7.99, currency: 'USD', image: 'https://picsum.photos/seed/p4a/200/200', shopName: 'Grace Foods' }],
    comments: [
      { id: 'c6', userId: 'u3', username: 'fatou_beauty', avatar: 'https://i.pravatar.cc/300?img=47', text: 'Grace tu cuisines trop bien 😋', likes: 890, createdAt: '1h' },
    ],
  },
  {
    id: 'v5', userId: 'u7', username: 'kojo_sneakers', displayName: 'Kojo Asante', avatar: 'https://i.pravatar.cc/300?img=53', isVerified: false,
    videoUrl: '', posterUrl: 'https://picsum.photos/seed/v5/600/1200',
    caption: 'Unboxing Air Jordan 1 Retro! Stock limité, taille 42. Commandez vite 👟',
    hashtags: ['sneakers', 'jordan', 'unboxing', 'mode', 'streetwear'],
    likes: 15600, shares: 450, saves: 890, views: 89000, music: 'Hip Hop Beats - Underground',
    country: 'Ghana',
    products: [{ id: 'p5', name: 'Sneakers Air Jordan 1 Retro', price: 189.99, currency: 'USD', image: 'https://picsum.photos/seed/p5a/200/200', shopName: 'Kojo Kicks' }],
    comments: [
      { id: 'c7', userId: 'u2', username: 'tech_with_kwame', avatar: 'https://i.pravatar.cc/300?img=33', text: 'Clean! Drop a link 🔥', likes: 67, createdAt: '4h' },
    ],
  },
  {
    id: 'v6', userId: 'u4', username: 'marco_fitness', displayName: 'Marco Rossi', avatar: 'https://i.pravatar.cc/300?img=15', isVerified: true,
    videoUrl: '', posterUrl: 'https://picsum.photos/seed/v6/600/1200',
    caption: '5 exercices pour des abdos en béton en 30 jours! Sans matériel 💪',
    hashtags: ['fitness', 'sport', 'abdos', 'motivation', 'workout'],
    likes: 134000, shares: 12000, saves: 45000, views: 1200000, music: 'Workout Motivation - EDM',
    country: 'France',
    products: [],
    comments: [
      { id: 'c8', userId: 'u6', username: 'luna_travel', avatar: 'https://i.pravatar.cc/300?img=44', text: 'Day 1 started today! 💪', likes: 1200, createdAt: '2h' },
    ],
  },
];

export const conversations: Conversation[] = [
  { id: 'cv1', userId: 'u1', username: 'amara_style', avatar: 'https://i.pravatar.cc/300?img=45', isVerified: true, lastMessage: 'Bonjour! La robe wax est disponible en M ?', lastTime: '2min', unread: 2, online: true, isSeller: true, shopName: 'Amara Fashion' },
  { id: 'cv2', userId: 'u3', username: 'fatou_beauty', avatar: 'https://i.pravatar.cc/300?img=47', isVerified: true, lastMessage: 'Merci pour votre commande! Expédition demain 📦', lastTime: '1h', unread: 0, online: true, isSeller: true, shopName: 'Fatou Beauty' },
  { id: 'cv3', userId: 'u5', username: 'grace_cooks', avatar: 'https://i.pravatar.cc/300?img=48', isVerified: true, lastMessage: 'La sauce sera de retour en stock vendredi', lastTime: '3h', unread: 1, online: false, isSeller: true, shopName: 'Grace Foods' },
  { id: 'cv4', userId: 'u2', username: 'tech_with_kwame', avatar: 'https://i.pravatar.cc/300?img=33', isVerified: true, lastMessage: 'Yes! The watch comes with 1 year warranty', lastTime: '5h', unread: 0, online: false, isSeller: true, shopName: 'TechZone GH' },
  { id: 'cv5', userId: 'u4', username: 'marco_fitness', avatar: 'https://i.pravatar.cc/300?img=15', isVerified: true, lastMessage: 'Let\'s go! Workout plan sent 💪', lastTime: '1j', unread: 0, online: false, isSeller: false },
];

export const messageThread: Record<string, Message[]> = {
  cv1: [
    { id: 'm1', senderId: 'u1', text: 'Bonjour! Bienvenue sur Amara Fashion ✨', time: '14:20', type: 'text' },
    { id: 'm2', senderId: 'u_me', text: 'Bonjour Amara! La robe wax premium est disponible en M?', time: '14:22', type: 'text' },
    { id: 'm3', senderId: 'u1', text: 'Oui! Nous avons la taille M en stock. C\'est $39.99', time: '14:23', type: 'text' },
    { id: 'm4', senderId: 'u1', text: '', time: '14:24', type: 'product' },
    { id: 'm5', senderId: 'u_me', text: 'Parfait, je commande maintenant!', time: '14:25', type: 'text' },
    { id: 'm6', senderId: 'u1', text: 'Super! Vous pouvez payer par MTN Mobile Money ou Orange Money 😊', time: '14:26', type: 'text' },
  ],
  cv2: [
    { id: 'm7', senderId: 'u3', text: 'Merci pour votre commande! Expédition demain 📦', time: '10:00', type: 'text' },
    { id: 'm8', senderId: 'u_me', text: 'Génial merci Fatou!', time: '10:05', type: 'text' },
  ],
  cv3: [
    { id: 'm9', senderId: 'u5', text: 'La sauce sera de retour en stock vendredi', time: '09:30', type: 'text' },
  ],
  cv4: [
    { id: 'm10', senderId: 'u2', text: 'Yes! The watch comes with 1 year warranty', time: '08:15', type: 'text' },
  ],
  cv5: [
    { id: 'm11', senderId: 'u4', text: 'Let\'s go! Workout plan sent 💪', time: 'Hier', type: 'text' },
  ],
};

export const notifications: NotificationItem[] = [
  { id: 'n1', type: 'like', userId: 'u1', username: 'amara_style', avatar: 'https://i.pravatar.cc/300?img=45', text: 'a aimé votre vidéo', time: '2min', read: false },
  { id: 'n2', type: 'order', userId: 'u3', username: 'fatou_beauty', avatar: 'https://i.pravatar.cc/300?img=47', text: 'Nouvelle commande: Sérum Karité x2 — $39.98', time: '15min', read: false },
  { id: 'n3', type: 'follow', userId: 'u5', username: 'grace_cooks', avatar: 'https://i.pravatar.cc/300?img=48', text: 'vous suit maintenant', time: '1h', read: false },
  { id: 'n4', type: 'comment', userId: 'u2', username: 'tech_with_kwame', avatar: 'https://i.pravatar.cc/300?img=33', text: 'a commenté votre vidéo: "Incroyable!"', time: '2h', read: true },
  { id: 'n5', type: 'payment', text: 'Paiement reçu: $39.99 via Orange Money', time: '3h', read: true },
  { id: 'n6', type: 'system', text: 'Votre abonnement BUSINESS VIP a été renouvelé pour 1 mois', time: '5h', read: true },
  { id: 'n7', type: 'like', userId: 'u4', username: 'marco_fitness', avatar: 'https://i.pravatar.cc/300?img=15', text: 'et 1 247 autres ont aimé votre vidéo', time: '8h', read: true },
  { id: 'n8', type: 'comment', userId: 'u7', username: 'kojo_sneakers', avatar: 'https://i.pravatar.cc/300?img=53', text: 'a répondu à votre commentaire', time: '1j', read: true },
  { id: 'n9', type: 'follow', userId: 'u6', username: 'luna_travel', avatar: 'https://i.pravatar.cc/300?img=44', text: 'vous suit maintenant', time: '2j', read: true },
];

export const transactions: Transaction[] = [
  { id: 't1', type: 'income', title: 'Vente: Robe Wax Premium', amount: 39.99, currency: 'USD', method: 'Orange Money', status: 'completed', date: '12 Nov, 14:30' },
  { id: 't2', type: 'income', title: 'Vente: Sérum Karité x2', amount: 39.98, currency: 'USD', method: 'MTN Mobile Money', status: 'completed', date: '12 Nov, 10:15' },
  { id: 't3', type: 'commission', title: 'Commission plateforme (5%)', amount: -2.00, currency: 'USD', method: 'Système', status: 'completed', date: '12 Nov, 10:15' },
  { id: 't4', type: 'withdrawal', title: 'Retrait vers Orange Money', amount: -80.00, currency: 'USD', method: 'Orange Money', status: 'pending', date: '11 Nov, 18:00' },
  { id: 't5', type: 'subscription', title: 'Abonnement BUSINESS VIP (mensuel)', amount: -24.99, currency: 'USD', method: 'Visa', status: 'completed', date: '10 Nov, 00:00' },
  { id: 't6', type: 'income', title: 'Vente: Sac à Main Cuir', amount: 54.99, currency: 'USD', method: 'PayPal', status: 'completed', date: '09 Nov, 16:20' },
  { id: 't7', type: 'income', title: 'Vente: Ensemble Wax Homme', amount: 49.99, currency: 'USD', method: 'Visa', status: 'completed', date: '08 Nov, 11:45' },
  { id: 't8', type: 'withdrawal', title: 'Retrait vers MTN Mobile Money', amount: -130.00, currency: 'USD', method: 'MTN Mobile Money', status: 'completed', date: '05 Nov, 09:00' },
];

export const subscriptionPlans: SubscriptionPlan[] = [
  {
    id: 'basic', tier: 'basic', name: 'SOCIAL BASIC', tagline: 'Accédez au réseau social mondial',
    priceMonthly: 0, priceYearly: 0, currency: 'USD', color: 'from-ink-600 to-ink-700',
    features: ['Accès au réseau social', 'Consultation des vidéos', 'Commentaires et interactions', 'Profil personnel', 'Messagerie privée'],
  },
  {
    id: 'premium', tier: 'premium', name: 'SOCIAL PREMIUM', tagline: 'Expérience sans limites',
    priceMonthly: 7.99, priceYearly: 79.99, currency: 'USD', color: 'from-accent-blue to-nexora-500',
    features: ['Tout Social Basic', 'Expérience sans publicité', 'Fonctionnalités sociales avancées', 'Personnalisation du profil', 'Statistiques personnelles', 'Badge Premium'],
  },
  {
    id: 'pro', tier: 'pro', name: 'PRO SELLER', tagline: 'Lancez votre boutique en ligne',
    priceMonthly: 15.99, priceYearly: 159.99, currency: 'USD', color: 'from-nexora-500 to-accent-purple',
    features: ['Tout Social Premium', 'Création d\'une boutique professionnelle', 'Publication de produits illimitée', 'Gestion des commandes', 'Statistiques commerciales', 'Outils de promotion', 'Badge Pro Seller'],
    popular: true,
  },
  {
    id: 'vip', tier: 'vip', name: 'BUSINESS VIP', tagline: 'Outils commerciaux avancés',
    priceMonthly: 24.99, priceYearly: 249.99, currency: 'USD', color: 'from-accent-purple to-accent-pink',
    features: ['Tout Pro Seller', 'Boutique avancée personnalisable', 'Outils marketing avancés', 'Analyses commerciales approfondies', 'Gestion avancée des produits & commandes', 'Assistance prioritaire 24/7', 'Badge VIP doré'],
  },
];

export const productReviews: Review[] = [
  { id: 'r1', username: 'fatou_beauty', avatar: 'https://i.pravatar.cc/300?img=47', rating: 5, text: 'Qualité exceptionnelle! Taille parfaitement et le tissu est magnifique.', date: '3 jours' },
  { id: 'r2', username: 'grace_cooks', avatar: 'https://i.pravatar.cc/300?img=48', rating: 5, text: 'Jolie robe, livraison rapide. Je recommande!', date: '1 semaine' },
  { id: 'r3', username: 'luna_travel', avatar: 'https://i.pravatar.cc/300?img=44', rating: 4, text: 'Belle robe mais la taille M est un peu grande. La qualité est top.', date: '2 semaines' },
];

export const sellerOrders: Order[] = [
  { id: 'o1', productImage: 'https://picsum.photos/seed/p1a/200/200', productName: 'Robe Wax Premium', buyerName: 'grace_cooks', buyerAvatar: 'https://i.pravatar.cc/300?img=48', amount: 39.99, currency: 'USD', status: 'processing', date: '12 Nov', country: 'Nigeria' },
  { id: 'o2', productImage: 'https://picsum.photos/seed/p7a/200/200', productName: 'Sac à Main Cuir', buyerName: 'luna_travel', buyerAvatar: 'https://i.pravatar.cc/300?img=44', amount: 54.99, currency: 'USD', status: 'shipped', date: '10 Nov', country: 'France' },
  { id: 'o3', productImage: 'https://picsum.photos/seed/p11a/200/200', productName: 'Ensemble Wax Homme', buyerName: 'kojo_sneakers', buyerAvatar: 'https://i.pravatar.cc/300?img=53', amount: 49.99, currency: 'USD', status: 'delivered', date: '08 Nov', country: 'Ghana' },
  { id: 'o4', productImage: 'https://picsum.photos/seed/p1a/200/200', productName: 'Robe Wax Premium x2', buyerName: 'fatou_beauty', buyerAvatar: 'https://i.pravatar.cc/300?img=47', amount: 79.98, currency: 'USD', status: 'delivered', date: '05 Nov', country: 'Côte d\'Ivoire' },
  { id: 'o5', productImage: 'https://picsum.photos/seed/p7a/200/200', productName: 'Sac à Main Cuir', buyerName: 'marco_fitness', buyerAvatar: 'https://i.pravatar.cc/300?img=15', amount: 54.99, currency: 'USD', status: 'pending', date: '12 Nov', country: 'France' },
];

export const adminStats: AdminStat[] = [
  { label: 'Utilisateurs totaux', value: '248 920', change: '+12,4%', trend: 'up' },
  { label: 'Vendeurs actifs', value: '3 420', change: '+8,7%', trend: 'up' },
  { label: 'Volume de ventes', value: '$229K', change: '+24,1%', trend: 'up' },
  { label: 'Revenus plateforme', value: '$11.5K', change: '+18,3%', trend: 'up' },
  { label: 'Vidéos publiées', value: '89 240', change: '+5,2%', trend: 'up' },
  { label: 'Signalements', value: '47', change: '-12%', trend: 'down' },
];

export const adminUsers: AdminUser[] = [
  { id: 'au1', username: 'amara_style', email: 'amara@mail.com', avatar: 'https://i.pravatar.cc/300?img=45', country: 'Sénégal', role: 'Vendeur VIP', status: 'active', joinedDate: 'Jan 2026', subscription: 'BUSINESS VIP' },
  { id: 'au2', username: 'tech_with_kwame', email: 'kwame@mail.com', avatar: 'https://i.pravatar.cc/300?img=33', country: 'Ghana', role: 'Vendeur Pro', status: 'active', joinedDate: 'Feb 2026', subscription: 'PRO SELLER' },
  { id: 'au3', username: 'grace_cooks', email: 'grace@mail.com', avatar: 'https://i.pravatar.cc/300?img=48', country: 'Nigeria', role: 'Vendeur VIP', status: 'active', joinedDate: 'Dec 2025', subscription: 'BUSINESS VIP' },
  { id: 'au4', username: 'marco_fitness', email: 'marco@mail.com', avatar: 'https://i.pravatar.cc/300?img=15', country: 'France', role: 'Utilisateur', status: 'active', joinedDate: 'Mar 2026', subscription: 'SOCIAL PREMIUM' },
  { id: 'au5', username: 'spam_bot_99', email: 'spam@mail.com', avatar: 'https://i.pravatar.cc/300?img=68', country: 'Inconnu', role: 'Utilisateur', status: 'banned', joinedDate: 'Nov 2026', subscription: 'SOCIAL BASIC' },
  { id: 'au6', username: 'fake_store', email: 'fake@mail.com', avatar: 'https://i.pravatar.cc/300?img=71', country: 'Inconnu', role: 'Vendeur', status: 'suspended', joinedDate: 'Nov 2026', subscription: 'PRO SELLER' },
];

export const reports: Report[] = [
  { id: 'rp1', reporter: 'fatou_beauty', target: 'Vidéo #v4521', type: 'Vidéo', reason: 'Contenu inapproprié', date: '12 Nov, 15:30', status: 'pending' },
  { id: 'rp2', reporter: 'grace_cooks', target: 'Utilisateur spam_bot_99', type: 'Utilisateur', reason: 'Spam / arnaque', date: '12 Nov, 12:00', status: 'pending' },
  { id: 'rp3', reporter: 'luna_travel', target: 'Produit #p882', type: 'Produit', reason: 'Produit contrefait', date: '11 Nov, 18:45', status: 'resolved' },
  { id: 'rp4', reporter: 'marco_fitness', target: 'Commentaire #c2210', type: 'Commentaire', reason: 'Harcèlement', date: '11 Nov, 09:20', status: 'resolved' },
  { id: 'rp5', reporter: 'kojo_sneakers', target: 'Boutique fake_store', type: 'Boutique', reason: 'Vendeur frauduleux', date: '10 Nov, 16:00', status: 'dismissed' },
];

export const categories = ['Mode', 'Tech', 'Beauté', 'Alimentation', 'Chaussures', 'Accessoires', 'Maison', 'Décoration', 'Santé'];

export const trendingHashtags = [
  { tag: 'wax', posts: '124K' },
  { tag: 'afrobeats', posts: '2,1M' },
  { tag: 'fashion', posts: '890K' },
  { tag: 'techreview', posts: '340K' },
  { tag: 'skincare', posts: '670K' },
  { tag: 'naijafood', posts: '230K' },
  { tag: 'sneakers', posts: '180K' },
  { tag: 'fitness', posts: '1,5M' },
];

export const formatNumber = (n: number): string => {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace('.0', '') + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace('.0', '') + 'K';
  return n.toString();
};

export const formatPrice = (price: number, _currency: string = 'USD'): string => {
  const abs = Math.abs(price);
  const num = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${price < 0 ? '-' : ''}$${num}`;
};

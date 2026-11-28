import { lazy, Suspense } from 'react';
import { AppProvider, useApp } from '@/context/AppContext';
import Sidebar from '@/components/Sidebar';
import BottomNav from '@/components/BottomNav';
import TopBar from '@/components/TopBar';
import Toast from '@/components/Toast';
import { ArrowLeft } from 'lucide-react';

const Home = lazy(() => import('@/pages/Home'));
const Discover = lazy(() => import('@/pages/Discover'));
const Marketplace = lazy(() => import('@/pages/Marketplace'));
const ProductDetail = lazy(() => import('@/pages/ProductDetail'));
const Cart = lazy(() => import('@/pages/Cart'));
const Publish = lazy(() => import('@/pages/Publish'));
const Profile = lazy(() => import('@/pages/Profile'));
const Messages = lazy(() => import('@/pages/Messages'));
const Notifications = lazy(() => import('@/pages/Notifications'));
const Subscriptions = lazy(() => import('@/pages/Subscriptions'));
const NexWallet = lazy(() => import('@/pages/NexWallet'));
const SellerStudio = lazy(() => import('@/pages/SellerStudio'));
const NexoraAI = lazy(() => import('@/pages/NexoraAI'));
const Admin = lazy(() => import('@/pages/Admin'));
const CommandCenter = lazy(() => import('@/pages/CommandCenter'));
const Settings = lazy(() => import('@/pages/Settings'));
const Shop = lazy(() => import('@/pages/Shop'));
const LocalSellerStudio = lazy(() => import('@/components/LocalSellerStudio'));
const CreatorStudio = lazy(() => import('@/pages/CreatorStudio'));
const LocalProductDetail = lazy(() => import('@/pages/LocalProductDetail'));
const AiVideoStudio = lazy(() => import('@/pages/AiVideoStudio'));

function AppContent() {
  const { currentUser, page, profileLoading, profileError, retryProfile, goBack, subscription } = useApp();

  if (profileLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-900 text-sm text-ink-200" role="status">
        Chargement sécurisé du compte…
      </div>
    );
  }

  if (profileError || !currentUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-900 px-4 text-center">
        <div className="max-w-md rounded-3xl border border-nexora-500/20 bg-ink-950/70 p-8">
          <h1 className="text-xl font-bold text-white">Votre profil n’est pas disponible</h1>
          <p className="mt-2 text-sm text-ink-200">{profileError || 'Réessayez dans un instant.'}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button onClick={goBack} className="inline-flex items-center gap-2 rounded-xl glass px-5 py-2.5 text-sm font-semibold text-white">
              <ArrowLeft size={16}/>Retour
            </button>
            <button onClick={retryProfile} className="rounded-xl bg-gradient-accent px-5 py-2.5 text-sm font-semibold text-white">
              Réessayer
            </button>
          </div>
        </div>
      </div>
    );
  }

  const restrictedPage =
    (page === 'admin' && !currentUser.isAdmin) ||
    (page === 'command-center' && !currentUser.isAdmin && !subscription?.access.commandCenter) ||
    (page === 'seller-studio' && !currentUser.isSeller && !currentUser.isAdmin && !subscription?.access.sellerStudio);

  if (restrictedPage) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-900 px-4 text-center">
        <div className="max-w-md rounded-3xl border border-nexora-500/20 bg-ink-950/70 p-8">
          <h1 className="text-xl font-bold text-white">Accès réservé</h1>
          <p className="mt-2 text-sm text-ink-200">Votre compte n’a pas le rôle requis pour ouvrir cet espace.</p>
          <button onClick={goBack} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-accent px-5 py-2.5 text-sm font-semibold text-white">
            <ArrowLeft size={16}/>Retour
          </button>
        </div>
      </div>
    );
  }

  const pagesWithoutTopBar = ['home', 'messages'];
  const showTopBar = !pagesWithoutTopBar.includes(page);

  const renderPage = () => {
    switch (page) {
      case 'home': return <Home />;
      case 'discover': return <Discover />;
      case 'marketplace': return <Marketplace />;
      case 'product': return <ProductDetail />;
      case 'local-product': return <LocalProductDetail />;
      case 'cart': return <Cart />;
      case 'publish': return <Publish />;
      case 'ai-video-studio': return <AiVideoStudio />;
      case 'profile': return <Profile />;
      case 'messages': return <Messages />;
      case 'notifications': return <Notifications />;
      case 'subscriptions': return <Subscriptions />;
      case 'wallet': return <NexWallet />;
      case 'seller-studio': return <><LocalSellerStudio />{(currentUser.isSeller || currentUser.isAdmin) && <SellerStudio />}</>;
      case 'nexora-ai': return <NexoraAI />;
      case 'admin': return <Admin />;
      case 'command-center': return <CommandCenter />;
      case 'creator-studio': return <CreatorStudio />;
      case 'settings': return <Settings />;
      case 'shop': return <Shop />;
      default: return <Home />;
    }
  };

  return (
      <div className="h-[100dvh] bg-ink-900">
      {import.meta.env.DEV && (
        <div className="border-b border-accent-orange/20 bg-accent-orange/10 px-4 py-2 text-center text-[11px] text-ink-100">
          Aperçu de développement — profils et contenus sociaux sont enregistrés dans PostgreSQL. Les paiements Sandbox sont archivés; seuls les paiements Shopify réels sont proposés.
        </div>
      )}
      <div className={`flex ${import.meta.env.DEV ? 'h-[calc(100dvh-38px)]' : 'h-[100dvh]'}`}>
        <Sidebar />
        <div className="flex flex-1 flex-col min-w-0">
          {showTopBar && <TopBar />}
          <main
            className={`${page === 'home' ? `min-h-0 flex-none overflow-hidden ${import.meta.env.DEV ? 'h-[calc(100dvh-96px-env(safe-area-inset-bottom))] lg:h-[calc(100dvh-38px)]' : 'h-[calc(100dvh-58px-env(safe-area-inset-bottom))] lg:h-[100dvh]'}` : 'min-h-0 flex-1'}`}
          >
            <Suspense fallback={<div className="flex min-h-48 items-center justify-center text-sm text-ink-300" role="status" aria-live="polite">Chargement de la page…</div>}>
              {renderPage()}
            </Suspense>
          </main>
        </div>
        <BottomNav />
        <Toast />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

import { AppProvider, useApp } from '@/context/AppContext';
import Sidebar from '@/components/Sidebar';
import BottomNav from '@/components/BottomNav';
import TopBar from '@/components/TopBar';
import Toast from '@/components/Toast';
import Auth from '@/pages/Auth';
import Home from '@/pages/Home';
import Discover from '@/pages/Discover';
import Marketplace from '@/pages/Marketplace';
import ProductDetail from '@/pages/ProductDetail';
import Cart from '@/pages/Cart';
import Publish from '@/pages/Publish';
import Profile from '@/pages/Profile';
import Messages from '@/pages/Messages';
import Notifications from '@/pages/Notifications';
import Subscriptions from '@/pages/Subscriptions';
import NexWallet from '@/pages/NexWallet';
import SellerStudio from '@/pages/SellerStudio';
import NexoraAI from '@/pages/NexoraAI';
import Admin from '@/pages/Admin';
import CommandCenter from '@/pages/CommandCenter';
import Settings from '@/pages/Settings';
import Shop from '@/pages/Shop';

function AppContent() {
  const { isAuthenticated, page } = useApp();

  if (!isAuthenticated) {
    return <Auth />;
  }

  const pagesWithoutTopBar = ['home', 'messages'];
  const showTopBar = !pagesWithoutTopBar.includes(page);

  const renderPage = () => {
    switch (page) {
      case 'home': return <Home />;
      case 'discover': return <Discover />;
      case 'marketplace': return <Marketplace />;
      case 'product': return <ProductDetail />;
      case 'cart': return <Cart />;
      case 'publish': return <Publish />;
      case 'profile': return <Profile />;
      case 'messages': return <Messages />;
      case 'notifications': return <Notifications />;
      case 'subscriptions': return <Subscriptions />;
      case 'wallet': return <NexWallet />;
      case 'seller-studio': return <SellerStudio />;
      case 'nexora-ai': return <NexoraAI />;
      case 'admin': return <Admin />;
      case 'command-center': return <CommandCenter />;
      case 'settings': return <Settings />;
      case 'shop': return <Shop />;
      default: return <Home />;
    }
  };

  return (
    <div className="flex min-h-screen bg-ink-900">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        {showTopBar && <TopBar />}
        <main className="flex-1">
          {renderPage()}
        </main>
      </div>
      <BottomNav />
      <Toast />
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

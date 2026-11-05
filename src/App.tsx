import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/common/Header';
import { AppIntroAnimation } from './components/common/AppIntroAnimation';
import { BottomNav } from './components/common/BottomNav';
import { FloatingCartBar } from './components/common/FloatingCartBar';
import { CartDrawer } from './components/common/CartDrawer';
import { LocationModal } from './components/common/LocationModal';
import { ToastContainer } from './components/common/Toast';
import { SignInModal } from './components/common/SignInModal';
import { StoreView } from './components/store/StoreView';
import { ProductDetailModal } from './components/store/ProductDetailModal';
import { CheckoutModal } from './components/checkout/CheckoutModal';
import { OrderTrackingModal } from './components/tracking/OrderTrackingModal';
import { AdminLayout } from './components/admin/AdminLayout';
import { configProblems, isBackendConfigured } from './lib/supabase';

// Top banner shown when required configuration is missing, allowing developers to inspect the UI on localhost.
const PreviewBanner: React.FC = () => {
  const [dismissed, setDismissed] = React.useState(false);
  if (dismissed) return null;

  return (
    <div className="bg-amber-500 text-stone-900 px-3.5 py-1.5 text-xs font-semibold flex items-center justify-between border-b border-amber-600 sticky top-0 z-50 shadow-xs">
      <div className="flex items-center gap-2 overflow-hidden text-ellipsis whitespace-nowrap">
        <span className="text-sm">⚡</span>
        <span>
          <strong>Local Preview Mode:</strong> Supabase backend is not configured in <code>.env.local</code>. Real checkout, authentication, and database saves are disabled.
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0 ml-2">
        <span className="bg-stone-900 text-white text-[10px] uppercase font-bold px-1.5 py-0.5 rounded">
          Preview
        </span>
        <button
          onClick={() => setDismissed(true)}
          className="text-stone-900 hover:text-black font-black px-1"
          aria-label="Dismiss banner"
        >
          ✕
        </button>
      </div>
    </div>
  );
};

const MainApp: React.FC = () => {
  const { activeView, catalogueStatus, catalogueError, refreshCatalogue } = useStore();

  return (
    <div className="min-h-screen bg-brand-bg text-brand-dark flex flex-col font-sans selection:bg-brand-yellow selection:text-brand-dark w-full max-w-full overflow-x-clip">
      <AppIntroAnimation />
      <ToastContainer />

      {activeView === 'admin' ? (
        <AdminLayout />
      ) : (
        <>
          <Header />
          <main className="flex-1 w-full max-w-full min-w-0">
            {catalogueStatus === 'error' ? (
              <div role="alert" className="max-w-md mx-auto my-16 p-6 bg-white rounded-3xl border border-red-200 text-center space-y-3">
                <h2 className="text-base font-black text-brand-dark">We couldn't load the store right now</h2>
                <p className="text-xs text-brand-muted">{catalogueError}</p>
                <button onClick={() => refreshCatalogue()} className="px-4 py-2 bg-brand-green text-white rounded-xl text-xs font-black">
                  Try again
                </button>
              </div>
            ) : catalogueStatus === 'loading' ? (
              <div role="status" className="max-w-7xl mx-auto p-6 grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label="Loading products">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-56 rounded-2xl bg-white border border-brand-border animate-pulse" />
                ))}
              </div>
            ) : (
              <StoreView />
            )}
          </main>
          <FloatingCartBar />
          <BottomNav />
        </>
      )}

      {/* Global Modals */}
      <CartDrawer />
      <LocationModal />
      <ProductDetailModal />
      <CheckoutModal />
      <OrderTrackingModal />
      <SignInModal />
    </div>
  );
};

export function App() {
  return (
    <StoreProvider>
      {!isBackendConfigured && <PreviewBanner />}
      <MainApp />
    </StoreProvider>
  );
}

export default App;

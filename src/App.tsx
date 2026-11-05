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

// Shown instead of the shop when required configuration is missing (never falls back to fake data).
const ConfigError: React.FC = () => (
  <div className="min-h-screen bg-brand-bg flex items-center justify-center p-4">
    <div className="bg-white max-w-lg w-full rounded-3xl border border-red-200 p-6 space-y-3 text-sm">
      <h1 className="text-lg font-black text-red-700">Store is not configured</h1>
      <ul className="list-disc pl-5 text-brand-dark space-y-1">
        {configProblems.map((p) => <li key={p}>{p}</li>)}
      </ul>
      <p className="text-brand-muted text-xs">
        Copy <code>.env.example</code> to <code>.env.local</code>, fill in the Supabase URL and anon key, and restart
        <code> npm run dev</code>. For a deployed site, set the same variables in the hosting dashboard and redeploy.
        See <code>docs/ENV_SETUP.md</code>.
      </p>
    </div>
  </div>
);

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
  if (!isBackendConfigured) return <ConfigError />;
  return (
    <StoreProvider>
      <MainApp />
    </StoreProvider>
  );
}

export default App;

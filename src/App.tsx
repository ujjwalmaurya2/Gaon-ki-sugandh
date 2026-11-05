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
import { isBackendConfigured } from './lib/supabase';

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

  const isTableMissingError =
    catalogueError &&
    (catalogueError.includes('schema cache') ||
      catalogueError.includes('PGRST205') ||
      catalogueError.includes('products') ||
      catalogueError.includes('relation'));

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
              <div
                role="alert"
                className="max-w-lg mx-auto my-12 p-6 sm:p-8 bg-white rounded-3xl border border-amber-300 shadow-xl text-center space-y-4"
              >
                <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-800 mx-auto flex items-center justify-center text-xl">
                  📦
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-brand-dark">
                    {isTableMissingError ? 'Supabase Connected — Tables Not Initialized' : "We couldn't load the store right now"}
                  </h2>
                  <p className="text-xs text-brand-muted mt-1 leading-relaxed">
                    {isTableMissingError
                      ? 'Your Supabase credentials are valid and connected! Next, run the SQL setup script to create your products, categories, and inventory tables.'
                      : catalogueError}
                  </p>
                </div>

                {isTableMissingError && (
                  <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200 text-left text-xs text-amber-950 space-y-2">
                    <p className="font-bold text-amber-900">Run the setup SQL in your Supabase Dashboard:</p>
                    <ol className="list-decimal pl-4 space-y-1 text-[11px] text-amber-900 leading-normal">
                      <li>
                        Go to <strong>Supabase Dashboard → SQL Editor → New query</strong>
                      </li>
                      <li>
                        Copy the script from <code className="bg-white px-1 rounded font-mono font-bold">supabase/full_schema_and_seed.sql</code>
                      </li>
                      <li>Click <strong>Run</strong> (creates all 20+ tables & products)</li>
                    </ol>
                  </div>
                )}

                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    onClick={() => refreshCatalogue()}
                    className="px-5 py-2.5 bg-brand-green hover:bg-brand-greenDark text-white rounded-xl text-xs font-black shadow-blinkit transition-colors"
                  >
                    Refresh & Load Store
                  </button>
                </div>
              </div>
            ) : catalogueStatus === 'loading' ? (
              <div
                role="status"
                className="max-w-7xl mx-auto p-6 grid grid-cols-2 sm:grid-cols-4 gap-3"
                aria-label="Loading products"
              >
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

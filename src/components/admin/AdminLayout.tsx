import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { DashboardTab } from './DashboardTab';
import { OrdersTab } from './OrdersTab';
import { ProductsTab } from './ProductsTab';
import { InventoryTab } from './InventoryTab';
import { CouponsTab } from './CouponsTab';
import { WhatsAppTab } from './WhatsAppTab';
import { SettingsTab } from './SettingsTab';
import { PosTab } from './PosTab';
import { OffersTab } from './OffersTab';
import { ReportsTab } from './ReportsTab';
import { TeamTab } from './TeamTab';
import { PushNotificationsTab } from './PushNotificationsTab';
import { BarcodesTab } from './BarcodesTab';
import { DeliveryTab } from './DeliveryTab';
import { SignInPanel } from '../common/SignInModal';
import { 
  LayoutDashboard, 
  ShoppingBag, 
  Package, 
  Boxes, 
  Tag, 
  MessageSquare, 
  Settings, 
  ArrowLeft, 
  LogOut,
  Menu, 
  X,
  ShieldCheck,
  Store,
  Sparkles,
  Receipt,
  BarChart3,
  Users,
  Navigation
} from 'lucide-react';

export const AdminLayout: React.FC = () => {
  const { setActiveView, settings, orders, adminProducts: products, offers, offlineSales, userId, profile, isStaff, isOwner, signOut } = useStore();

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [barcodeCandidate,setBarcodeCandidate]=useState('');

  // Count low stock for badge
  const lowStockCount = products.reduce((count, p) => {
    return p.variants.some((v) => v.isActive !== false && v.stock <= p.lowStockThreshold) ? count + 1 : count;
  }, 0);
  const openOrders = orders.filter((o) => ['Confirmed', 'Preparing', 'Ready for Dispatch', 'Out for Delivery'].includes(o.status)).length;

  const activeOffersCount = offers.filter((o) => o.status === 'active').length;

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" />, staff: true },
    { 
      id: 'pos', 
      label: 'Offline Sales / POS', 
      icon: <Receipt className="w-4 h-4" />,
      badge: offlineSales.length > 0 ? `${offlineSales.length}` : undefined,
      staff: true,
      badgeColor: 'bg-emerald-500 text-white'
    },
    { 
      id: 'orders', 
      label: 'Online Orders', 
      icon: <ShoppingBag className="w-4 h-4" />,
      badge: openOrders > 0 ? `${openOrders} open` : undefined,
      staff: true,
    },
    { id: 'delivery', label: 'Delivery & GPS', icon: <Navigation className="w-4 h-4" /> },
    { 
      id: 'offers', 
      label: 'Bumper Offers', 
      icon: <Sparkles className="w-4 h-4" />,
      badge: activeOffersCount > 0 ? `${activeOffersCount} Live` : undefined,
      badgeColor: 'bg-amber-500 text-white'
    },
    { id: 'products', label: 'Products', icon: <Package className="w-4 h-4" />, staff: true },
    { 
      id: 'inventory', 
      label: 'Inventory', 
      icon: <Boxes className="w-4 h-4" />,
      badge: lowStockCount > 0 ? `${lowStockCount} Low` : undefined,
      badgeColor: 'bg-red-500 text-white',
      staff: true,
    },
    { id: 'coupons', label: 'Coupons', icon: <Tag className="w-4 h-4" /> },
    { id: 'whatsapp', label: 'WhatsApp Share', icon: <MessageSquare className="w-4 h-4" />, staff: true },
    { id: 'reports', label: 'Sales Reports', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'team', label: 'Team & Audit', icon: <Users className="w-4 h-4" /> },
    { id: 'push', label: 'Push Notifications', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'barcodes', label: 'Barcodes & Labels', icon: <Tag className="w-4 h-4" /> },
    { id: 'settings', label: 'Store Settings', icon: <Settings className="w-4 h-4" /> },
  ].filter((item) => isOwner || item.staff);  // UI convenience only; the database enforces every permission

  // Access gate: the panel renders only for an active staff/owner account (role read from the database).
  if (!isStaff) {
    return (
      <div className="min-h-screen bg-brand-bg flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl max-w-sm w-full p-6 border border-brand-border shadow-xl space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-brand-green" />
            <h1 className="text-base font-black text-brand-dark">Store admin</h1>
          </div>
          {!userId ? (
            <SignInPanel heading="Continue with your staff or owner Google account." />
          ) : (
            <div className="space-y-3 text-xs text-brand-dark">
              <p>
                <strong>{profile?.email ?? 'This account'}</strong> does not have staff access
                {profile && !profile.is_active ? ' (account deactivated)' : ''}. Ask the store owner to add you.
              </p>
              <button onClick={signOut} className="w-full py-2 bg-brand-bg border border-brand-border rounded-xl font-bold">Sign out</button>
            </div>
          )}
          <button onClick={() => setActiveView('store')} className="w-full py-2 text-xs font-black text-brand-green">&larr; Back to store</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-bg flex flex-col antialiased">
      {/* Admin Top Bar */}
      <header className="bg-brand-green text-white px-4 sm:px-6 py-2.5 flex items-center justify-between border-b border-brand-greenDark shadow-sm sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-brand-yellow text-brand-dark flex items-center justify-center font-black text-sm shadow-xs">
              🌿
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-black tracking-tight flex items-center gap-1.5">
                <span>{settings.storeName}</span>
                <span className="text-[10px] font-black uppercase px-2 py-0.2 bg-brand-yellow text-brand-dark rounded">
                  {isOwner ? 'Owner' : 'Staff'}
                </span>
              </h1>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden lg:inline text-[11px] text-white/80">{profile?.email}</span>
          <button
            onClick={signOut}
            className="px-3 py-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>

          {/* Return to Customer Store */}
          <button
            onClick={() => setActiveView('store')}
            className="px-3.5 py-1.5 bg-brand-yellow hover:bg-yellow-400 text-brand-dark rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
          >
            <Store className="w-4 h-4" />
            <span>View Customer Store</span>
          </button>
        </div>
      </header>

      {/* Main Admin Body */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto p-3 sm:p-6 gap-6">
        {/* Sidebar (Desktop) */}
        <aside className="hidden md:flex flex-col w-56 shrink-0 space-y-1">
          <div className="p-3 bg-white rounded-2xl border border-brand-border space-y-1 shadow-xs">
            <div className="px-3 py-1.5 text-[10px] font-black uppercase text-brand-muted tracking-wider">
              Management
            </div>

            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-brand-green text-white shadow-blinkit'
                      : 'text-brand-dark hover:bg-brand-bg hover:text-brand-green'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className={`text-[10px] font-black px-1.5 py-0.2 rounded-full ${
                      item.badgeColor || (isActive ? 'bg-brand-yellow text-brand-dark' : 'bg-brand-greenLight text-brand-green')
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Data source note */}
          <div className="p-4 bg-brand-yellowPale rounded-2xl border border-brand-yellow/50 mt-4 space-y-2 text-xs">
            <div className="flex items-center gap-1.5 text-brand-dark font-black">
              <ShieldCheck className="w-4 h-4 text-brand-green" />
              <span>Live store data</span>
            </div>
            <p className="text-[11px] text-brand-muted leading-relaxed">
              Changes are saved to the store database; every stock change is recorded in the ledger.
            </p>
          </div>
        </aside>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 md:hidden bg-black/50 backdrop-blur-xs flex">
            <div className="w-64 bg-white h-full p-4 space-y-2 shadow-2xl flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-brand-border pb-3 mb-3">
                  <span className="font-black text-brand-dark text-sm">Navigation</span>
                  <button onClick={() => setMobileMenuOpen(false)} className="text-brand-muted">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-1">
                  {navItems.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                        activeTab === item.id
                          ? 'bg-brand-green text-white'
                          : 'text-brand-dark hover:bg-brand-bg'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {item.icon}
                        <span>{item.label}</span>
                      </div>
                      {item.badge && (
                        <span className="text-[10px] font-black px-1.5 py-0.2 rounded-full bg-brand-yellow text-brand-dark">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-brand-border">
                <button
                  onClick={() => {
                    setActiveView('store');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-2.5 bg-brand-yellow text-brand-dark text-xs font-black rounded-xl text-center"
                >
                  View Storefront
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Active Tab View */}
        <main className="flex-1 min-w-0">
          {activeTab === 'dashboard' && <DashboardTab onNavigate={(tab) => setActiveTab(tab)} />}
          <div hidden={activeTab !== 'pos'}><PosTab active={activeTab === 'pos'} onAssignBarcode={isOwner?(code=>{setBarcodeCandidate(code);setActiveTab('barcodes');}):undefined} /></div>
          {activeTab === 'orders' && <OrdersTab />}
          {activeTab === 'delivery' && isOwner && <DeliveryTab />}
          {activeTab === 'offers' && isOwner && <OffersTab />}
          {activeTab === 'products' && <ProductsTab />}
          {activeTab === 'inventory' && <InventoryTab />}
          {activeTab === 'coupons' && isOwner && <CouponsTab />}
          {activeTab === 'whatsapp' && <WhatsAppTab />}
          {activeTab === 'settings' && isOwner && <SettingsTab />}
          {activeTab === 'reports' && isOwner && <ReportsTab />}
          {activeTab === 'team' && isOwner && <TeamTab />}
          {activeTab === 'push' && isOwner && <PushNotificationsTab />}
          {activeTab === 'barcodes' && isOwner && <BarcodesTab candidate={barcodeCandidate} />}
        </main>
      </div>
    </div>
  );
};

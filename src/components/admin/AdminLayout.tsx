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
import { AdminMobileMenu } from './AdminMobileMenu';
import { useAdminMobileTables } from './useAdminMobileTables';
import './AdminMobile.css';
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
  Navigation,
  RefreshCw,
  MoreHorizontal
} from 'lucide-react';

export const AdminLayout: React.FC = () => {
  const { setActiveView, settings, orders, adminProducts: products, offers, offlineSales, userId, profile, isStaff, isOwner, signOut, refreshCatalogue, refreshOrders, refreshInventoryLog } = useStore();
  const contentRef = useAdminMobileTables(isStaff);
  const [refreshing, setRefreshing] = useState(false);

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
  const selectTab = (tab: string) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    if (window.matchMedia('(max-width: 767px)').matches) window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const quickTabs = ['dashboard', 'orders', 'inventory', 'pos'];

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
    <div className="gks-admin min-h-screen bg-brand-bg flex flex-col antialiased">
      {/* Admin Top Bar */}
      <header className="gks-admin-header bg-brand-green text-white px-4 sm:px-6 py-2.5 flex items-center justify-between border-b border-brand-greenDark shadow-sm sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close admin menu' : 'Open admin menu'}
            aria-expanded={mobileMenuOpen}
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
            aria-label="Sign out of admin"
            className="px-3 py-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>

          {/* Return to Customer Store */}
          <button
            type="button"
            onClick={() => setActiveView('store')}
            aria-label="View customer store"
            className="px-3.5 py-1.5 bg-brand-yellow hover:bg-yellow-400 text-brand-dark rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
          >
            <Store className="w-4 h-4" />
            <span className="hidden sm:inline">View Customer Store</span><span className="sm:hidden">Store</span>
          </button>
        </div>
      </header>
      <div className="md:hidden px-3 py-3 bg-white border-b flex items-center justify-between gap-3">
        <div className="min-w-0"><p className="text-[10px] font-bold text-brand-muted uppercase">Store management</p><h2 className="font-black text-sm">{navItems.find(item => item.id === activeTab)?.label}</h2></div>
        <button aria-label="Refresh admin data" disabled={refreshing} onClick={async () => { setRefreshing(true); try { await Promise.all([refreshCatalogue(), refreshOrders(), refreshInventoryLog()]); } finally { setRefreshing(false); } }} className="min-h-11 px-3 border rounded-xl text-xs font-bold text-brand-green flex items-center gap-2"><RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}/>{refreshing ? 'Refreshing…' : 'Refresh'}</button>
      </div>

      {/* Main Admin Body */}
      <div className="flex-1 flex max-w-7xl w-full min-w-0 mx-auto p-3 sm:p-6 gap-6">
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
        {mobileMenuOpen && <AdminMobileMenu items={navItems} active={activeTab} onSelect={selectTab} onClose={() => setMobileMenuOpen(false)} onStore={() => { setActiveView('store'); setMobileMenuOpen(false); }}/>
        }

        {/* Active Tab View */}
        <main ref={contentRef} className="gks-admin-content flex-1 min-w-0" data-admin-section={activeTab}>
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
      <nav aria-label="Mobile admin shortcuts" className="admin-mobile-dock md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t shadow-lg grid grid-cols-5 px-2 pt-2">
        {quickTabs.map(id => {
          const item = navItems.find(entry => entry.id === id);
          if (!item) return null;
          return <button key={id} aria-label={`Admin ${id}`} aria-current={activeTab === id ? 'page' : undefined} onClick={() => selectTab(id)} className={`relative flex flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold ${activeTab === id ? 'text-brand-green bg-emerald-50' : 'text-brand-muted'}`}>
            {item.icon}<span>{id === 'dashboard' ? 'Overview' : id === 'orders' ? 'Orders' : id === 'inventory' ? 'Stock' : 'POS'}</span>
            {id === 'orders' && openOrders > 0 && <span className="absolute top-0 right-2 text-[9px] bg-brand-green text-white rounded-full px-1.5">{openOrders}</span>}
            {id === 'inventory' && lowStockCount > 0 && <span className="absolute top-0 right-2 text-[9px] bg-red-600 text-white rounded-full px-1.5">{lowStockCount}</span>}
          </button>;
        })}
        <button aria-label="More admin sections" aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(true)} className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold rounded-xl ${!quickTabs.includes(activeTab) ? 'text-brand-green bg-emerald-50' : 'text-brand-muted'}`}><MoreHorizontal className="w-5 h-5"/><span>More</span></button>
      </nav>
    </div>
  );
};

import { products } from './fixtureData';
export const useStore = () => ({
  profile: { id: '11000000-0000-4000-8000-000000000001', role: 'owner', is_active: true },
  products,
  adminProducts: products,
  offlineSales: [],
  isOwner: true,
  settings: {
    storeName: 'Gaon Ki Sugandh',
    storeAddress: 'Civil Lines, Prayagraj',
    contactNumber: '',
    gstNumber: '',
  },
  showToast: (message: string) =>
    window.dispatchEvent(new CustomEvent('fixture-toast', { detail: message })),
  refreshOrders: async () => {},
  refreshCatalogue: async () => {},
  refreshInventoryLog: async () => {},
  inventoryLogs: [],
  cancelOrder: async () => {},
});

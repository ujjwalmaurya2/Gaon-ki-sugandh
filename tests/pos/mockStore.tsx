import { products } from './fixtureData';
export const useStore = () => ({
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
  cancelOrder: async () => {},
});

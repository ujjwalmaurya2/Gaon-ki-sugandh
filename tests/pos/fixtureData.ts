// Test-only catalogue. Never imported by the production app.
export const products: any[] = [
  {
    id: '22000000-0000-4000-8000-000000000001',
    name: 'Test Mustard Oil',
    hindiName: 'सरसों तेल',
    category: 'oils',
    isAvailable: true,
    image: '/products/kali-mustard-oil.webp',
    variants: [
      {
        id: '33000000-0000-4000-8000-000000000001',
        sku: 'TEST-OIL-1',
        name: '1 L',
        sellingPrice: 200,
        mrp: 250,
        stock: 3,
        isActive: true,
        barcodeValue: 'GKS000001000001',
      },
      {
        id: '33000000-0000-4000-8000-000000000002',
        sku: 'TEST-OIL-5',
        name: '5 L',
        sellingPrice: 900,
        mrp: 1200,
        stock: 2,
        isActive: true,
        barcodeValue: 'GKS000001000002',
      },
    ],
  },
];

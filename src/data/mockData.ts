import type { Category } from '../types';

// Fixed storefront categories (ids match public.categories). Descriptions are neutral until
// the owner supplies verified copy; do not add certification or health claims here.

export const CATEGORIES: Category[] = [
  {
    id: 'oils',
    name: 'Oils',
    hindiName: 'तेल',
    icon: 'Droplets',
    image: '/products/mustard-oil.jpg',
    description: 'Cooking oils for everyday Indian kitchens'
  },
  {
    id: 'atta',
    name: 'Atta & Flour',
    hindiName: 'आटा',
    icon: 'Wheat',
    image: '/products/wheat-atta.jpg',
    description: 'Whole wheat atta and other flours'
  },
  {
    id: 'dal',
    name: 'Dal & Pulses',
    hindiName: 'दालें',
    icon: 'Coins',
    image: '/products/toor-dal.jpg',
    description: 'Everyday dals and pulses'
  },
  {
    id: 'rice',
    name: 'Rice & Grains',
    hindiName: 'चावल',
    icon: 'Soup',
    image: '/products/basmati-rice.svg',
    description: 'Rice varieties and grains'
  },
  {
    id: 'spices',
    name: 'Spices & Masalas',
    hindiName: 'मसाले',
    icon: 'Flame',
    image: '/products/turmeric.jpg',
    description: 'Whole and ground spices'
  },
  {
    id: 'dairy',
    name: 'Ghee & Dairy',
    hindiName: 'घी',
    icon: 'Milk',
    image: '/products/desi-ghee.svg',
    description: 'Ghee and dairy staples'
  },
  {
    id: 'essentials',
    name: 'Healthy Essentials',
    hindiName: 'ज़रूरी सामान',
    icon: 'Sparkles',
    image: '/products/wild-honey.svg',
    description: 'Jaggery, honey, salt, seeds and other staples'
  }
];

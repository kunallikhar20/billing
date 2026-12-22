
import { MenuItem } from './types';

export const MENU_ITEMS: MenuItem[] = [
  // --- PRIORITY ITEMS (Pinned to Top) ---
  {
    id: 'roti',
    name: 'Roti',
    nameMarathi: 'पोळी / रोटी',
    category: 'Breads',
    type: 'Veg',
    variants: [
      { variant: 'Add', price: 10 },
    ],
  },
  {
    id: 'water_bottle',
    name: 'Water Bottle',
    nameMarathi: 'पाणी बॉटल',
    category: 'Beverages',
    type: 'Veg',
    variants: [
      { variant: 'Half', price: 10 },
      { variant: 'Full', price: 20 },
    ],
  },

  // --- Main Course (Non-Veg) ---
  {
    id: 'khur_paya',
    name: 'Khur (Paya)',
    nameMarathi: 'खूर (पाया)',
    category: 'Main Course',
    type: 'Non-Veg',
    variants: [
      { variant: 'Half', price: 180 },
      { variant: 'Full', price: 300 },
    ],
  },
  {
    id: 'mutton',
    name: 'Mutton',
    nameMarathi: 'मटण',
    category: 'Main Course',
    type: 'Non-Veg',
    variants: [
      { variant: 'Half', price: 180 },
      { variant: 'Full', price: 300 },
    ],
  },
  {
    id: 'chicken',
    name: 'Chicken',
    nameMarathi: 'चिकन',
    category: 'Main Course',
    type: 'Non-Veg',
    variants: [
      { variant: 'Half', price: 150 },
      { variant: 'Full', price: 250 },
    ],
  },
  {
    id: 'kheema',
    name: 'Kheema',
    nameMarathi: 'खिमा',
    category: 'Main Course',
    type: 'Non-Veg',
    variants: [
      { variant: 'Half', price: 180 },
      { variant: 'Full', price: 300 },
    ],
  },
  {
    id: 'sundari',
    name: 'Sundari',
    nameMarathi: 'सुंदरी',
    category: 'Main Course',
    type: 'Non-Veg',
    variants: [
      { variant: 'Half', price: 100 },
      { variant: 'Full', price: 180 },
    ],
  },
  {
    id: 'sundari_fry',
    name: 'Sundari Fry',
    nameMarathi: 'सुंदरी फ्राय',
    category: 'Main Course',
    type: 'Non-Veg',
    variants: [
      { variant: 'Half', price: 120 },
      { variant: 'Full', price: 200 },
    ],
  },
  {
    id: 'egg_curry',
    name: 'Egg Curry',
    nameMarathi: 'अंडा करी',
    category: 'Main Course',
    type: 'Non-Veg',
    variants: [
      { variant: 'Half', price: 80 },
      { variant: 'Full', price: 120 },
    ],
  },
  {
    id: 'egg_curry_fry',
    name: 'Egg Curry Fry',
    nameMarathi: 'अंडा करी फ्राय',
    category: 'Main Course',
    type: 'Non-Veg',
    variants: [
      { variant: 'Full', price: 150 },
    ],
  },

  // --- Main Course (Veg) ---
  {
    id: 'dal_fry',
    name: 'Dal Fry',
    nameMarathi: 'दाल फ्राय',
    category: 'Main Course',
    type: 'Veg',
    variants: [
      { variant: 'Half', price: 80 },
      { variant: 'Full', price: 150 },
    ],
  },
  {
    id: 'dal_tadka',
    name: 'Dal Tadka',
    nameMarathi: 'दाल तडका',
    category: 'Main Course',
    type: 'Veg',
    variants: [
      { variant: 'Half', price: 90 },
      { variant: 'Full', price: 170 },
    ],
  },

  // --- Rice ---
  {
    id: 'plain_rice',
    name: 'Plain Rice',
    nameMarathi: 'साधा भात',
    category: 'Rice',
    type: 'Veg',
    variants: [
      { variant: 'Half', price: 40 },
      { variant: 'Full', price: 80 },
    ],
  },
  {
    id: 'jeera_rice',
    name: 'Jeera Rice',
    nameMarathi: 'जिरा राईस',
    category: 'Rice',
    type: 'Veg',
    variants: [
      { variant: 'Half', price: 50 },
      { variant: 'Full', price: 100 },
    ],
  },
  {
    id: 'garlic_rice',
    name: 'Garlic Rice',
    nameMarathi: 'लसूण राईस',
    category: 'Rice',
    type: 'Veg',
    variants: [
      { variant: 'Half', price: 60 },
      { variant: 'Full', price: 120 },
    ],
  },

  // --- Sides ---
  {
    id: 'boiled_egg',
    name: 'Boiled Egg',
    nameMarathi: 'उकडलेले अंडे',
    category: 'Sides',
    type: 'Non-Veg',
    variants: [
      { variant: 'Half', price: 20 },
      { variant: 'Full', price: 40 },
    ],
  },
  {
    id: 'boiled_egg_fry',
    name: 'Boiled Egg Fry',
    nameMarathi: 'उकडलेले अंडे फ्राय',
    category: 'Sides',
    type: 'Non-Veg',
    variants: [
      { variant: 'Add', price: 50 },
    ],
  },
  {
    id: 'papad',
    name: 'Papad',
    nameMarathi: 'पापड',
    category: 'Sides',
    type: 'Veg',
    variants: [
      { variant: 'Add', price: 20 },
    ],
  },
  {
    id: 'gravy',
    name: 'Gravy',
    nameMarathi: 'रस्सा / ग्रेव्ही',
    category: 'Sides',
    type: 'Non-Veg',
    variants: [
      { variant: 'Add', price: 30 },
    ],
  },
  {
    id: 'extra_addon',
    name: 'Extra Add-on',
    nameMarathi: 'इतर ऑर्डर्स',
    category: 'Sides',
    type: 'Veg',
    variants: [
      { variant: 'Add', price: 0 }, // Custom price
    ],
  },

  // --- Beverages ---
  {
    id: 'soda_bottle',
    name: 'Soda Bottle',
    nameMarathi: 'सोडा',
    category: 'Beverages',
    type: 'Veg',
    variants: [
      { variant: 'Add', price: 30 },
    ],
  },

  // --- Special ---
  {
    id: 'special_kg',
    name: 'Special Order (Kg)',
    nameMarathi: 'स्पेशल ऑर्डर (किलो)',
    category: 'Main Course',
    type: 'Non-Veg',
    variants: [
      { variant: 'Add', price: 400 },
    ],
  }
];

export const RESTAURANT_INFO = {
  name: "Ravi Saoji",
  subName: "Family Restaurant",
  address: "Omkar Nagar Road, Manewada Ring Rd, Nagpur 440027",
  phone1: "9860208682",
  phone2: "9595619235",
  devName: "Agastya Zenith Technologies",
  devContact: "+91 8668262217"
};

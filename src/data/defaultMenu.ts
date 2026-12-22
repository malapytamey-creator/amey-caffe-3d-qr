import type {CafeSettings, Category, DishItem, DishShape} from '../types';

export const CATEGORIES: Category[] = ['Food', 'Coffee', 'Drinks', 'Desserts'];

export const DISH_SHAPES: {value: DishShape; label: string}[] = [
  {value: 'cup', label: 'Cup (Hot drink)'},
  {value: 'glass', label: 'Tall glass (Cold drink)'},
  {value: 'cake', label: 'Layered cake'},
  {value: 'donut', label: 'Glazed donut'},
  {value: 'burger', label: 'Classic burger'},
  {value: 'deluxe', label: 'Deluxe cheeseburger'},
  {value: 'pizza', label: 'Pizza'},
  {value: 'fries', label: 'Fries box'},
];

export const FALL_PRESETS: {value: string; label: string}[] = [
  {value: 'bean', label: 'Coffee beans'},
  {value: 'bean ice', label: 'Coffee beans & ice'},
  {value: 'mango leaf', label: 'Mango & mint leaf'},
  {value: 'leaf cardamom ginger', label: 'Chai leaf, cardamom & ginger'},
  {value: 'choc cherry', label: 'Chocolate & cherry'},
  {value: 'berry donut', label: 'Strawberry & donut'},
  {value: 'bun cheese leaf tomato', label: 'Burger bun, cheese, leaf & tomato'},
  {value: 'tomato basil mozzarella', label: 'Tomato, basil & mozzarella'},
  {value: 'fry potato chilli', label: 'Fries, potato & chilli'},
  {value: 'cocoa foam milk', label: 'Cocoa, foam & milk'},
  {value: 'sprinkles glaze cream', label: 'Sprinkles, glaze & cream'},
];

export const THEME_MAP: Record<Category, [string, string, string, string]> = {
  Coffee: ['#bfe5e3', '#eef9f8', '#123f42', '#14757a'],
  Drinks: ['#ffe08a', '#fff9e6', '#4a3500', '#946200'],
  Desserts: ['#ffc1da', '#fff0f6', '#561536', '#bd2f6c'],
  Food: ['#cdeeb0', '#f3faec', '#1f3d14', '#3f7d20'],
};

export const TINT_MAP: Record<Category, string> = {
  Coffee: '#bfe5e3',
  Drinks: '#ffe08a',
  Desserts: '#ffc1da',
  Food: '#cdeeb0',
};

export const DEFAULT_SETTINGS: CafeSettings = {
  cafeName: 'Pista Café',
  staffPin: '1234',
  stampsRequired: 6,
  whatsappCountryCode: '91',
  offerBannerEnabled: false,
  offerBannerText: '',
  welcomeVoiceEnabled: true,
};

export const VOICE_WORDS: Record<string, RegExp> = {
  sweet: /sweet|meetha|dessert/,
  spicy: /spic|teekha|tikha/,
  cold: /cold|thanda|chill/,
  hot: /\bhot\b|garam/,
  coffee: /coffee/,
  tea: /\btea\b|chai/,
  chocolate: /choco/,
  cheese: /cheese/,
  snack: /snack/,
  meal: /hungry|meal|lunch|dinner|bhook/,
  drink: /drink|thirsty/,
  veg: /\bveg/,
  nonveg: /nonveg/,
};

export const DEFAULT_MENU: DishItem[] = [
  {
    id: 'dish-classic-cheeseburger',
    name: 'Classic cheeseburger',
    price: 290,
    category: 'Food',
    tags: 'cheese snack meal filling nonveg',
    shape: 'deluxe',
    color: 0x5c8a2e,
    description: 'Non-veg. Grilled patty, cheddar and caramelised onions',
    ingredients:
      'Brioche bun,Lettuce,Tomato,Caramelised onions,Cheddar,Grilled patty,House sauce,Pickles',
    fallKinds: 'bun cheese leaf tomato',
    anchors: [
      [1.5, 0, 1.35],
      [1.6, 0, 0.62],
      [1.5, 0, 0.24],
      [1.5, 0, 0],
      [1.55, 0, -0.24],
      [1.5, 0, -0.48],
      [1.55, 0, -0.72],
      [1.8, 0, -0.94],
    ],
    available: true,
  },
  {
    id: 'dish-veg-burger',
    name: 'Veg burger',
    price: 210,
    category: 'Food',
    tags: 'veg snack meal filling',
    shape: 'burger',
    color: 0x5c8a2e,
    description: 'Crisp patty, cheese and house sauce',
    ingredients: 'Sesame bun,Veg patty,Cheese,Lettuce,House sauce',
    fallKinds: 'bun cheese leaf tomato',
    anchors: [
      [0, 0, 1.45],
      [1.3, 0, 0.08],
      [1.3, 0, 0.55],
      [1.3, 0, -0.36],
      [1.3, 0, -0.82],
    ],
    available: true,
  },
  {
    id: 'dish-margherita-pizza',
    name: 'Margherita pizza',
    price: 320,
    category: 'Food',
    tags: 'veg cheese meal filling',
    shape: 'pizza',
    color: 0xd8402c,
    description: 'Fresh basil and stretchy mozzarella',
    ingredients: 'Dough,Tomato sauce,Mozzarella,Basil,Olive oil',
    fallKinds: 'tomato basil mozzarella',
    anchors: [
      [1.7, 0, -0.85, 0xd9a05b],
      [1, -70, -0.6, 0xd8402c],
      [0.9, 70, -0.6, 0xfff0c2],
      [0.9, 180, -0.55, 0x3c7a2a],
      [1.7, 130, -0.8, 0xc9b037],
    ],
    available: true,
  },
  {
    id: 'dish-peri-peri-fries',
    name: 'Peri peri fries',
    price: 150,
    category: 'Food',
    tags: 'veg spicy snack',
    shape: 'fries',
    color: 0xf2b33d,
    description: 'Crunchy fries with a fiery dust',
    ingredients: 'Potato,Peri peri spice,Salt,Sunflower oil',
    fallKinds: 'fry potato chilli',
    anchors: [
      [0, 0, 0.8],
      [1.6, -60, -0.8, 0xc0301a],
      [1.6, 60, -0.8, 0xffffff],
      [1.6, 180, -0.8, 0xf2c230],
    ],
    available: true,
  },
  {
    id: 'dish-cappuccino',
    name: 'Cappuccino',
    price: 160,
    category: 'Coffee',
    tags: 'hot coffee drink',
    shape: 'cup',
    color: 0x9a623a,
    description: 'Velvety espresso with thick foam',
    ingredients: 'Espresso,Steamed milk,Milk foam,Cocoa dust',
    fallKinds: 'bean',
    anchors: [
      [0, 0, -0.72],
      [0, 0, -0.27],
      [0, 0, 0.14],
      [0, 0, 0.55],
    ],
    available: true,
  },
  {
    id: 'dish-cold-coffee',
    name: 'Cold coffee',
    price: 190,
    category: 'Coffee',
    tags: 'cold sweet coffee drink',
    shape: 'glass',
    color: 0xa9764f,
    description: 'Chilled, creamy and sweet',
    ingredients: 'Coffee,Chilled milk,Sugar,Ice,Cream',
    fallKinds: 'bean ice',
    anchors: [
      [0, 0, -0.6],
      [0, 0, 0.1],
      [1.6, 60, -0.8, 0xffffff],
      [0, 0, 0.8],
      [0, 0, 1.45],
    ],
    available: true,
  },
  {
    id: 'dish-mango-shake',
    name: 'Mango shake',
    price: 180,
    category: 'Drinks',
    tags: 'cold sweet drink',
    shape: 'glass',
    color: 0xffb522,
    description: 'Thick shake made with Alphonso mango',
    ingredients: 'Alphonso mango,Milk,Sugar,Ice cream',
    fallKinds: 'mango leaf',
    anchors: [
      [0, 0, 0.15],
      [0, 0, -0.6],
      [1.6, 60, -0.8, 0xffffff],
      [0, 0, 1.3],
    ],
    available: true,
  },
  {
    id: 'dish-masala-chai',
    name: 'Masala chai',
    price: 80,
    category: 'Drinks',
    tags: 'hot tea drink',
    shape: 'cup',
    color: 0xc58b55,
    description: 'Ginger and cardamom, brewed strong',
    ingredients: 'Assam tea,Milk,Ginger,Cardamom,Sugar',
    fallKinds: 'leaf cardamom ginger',
    anchors: [
      [0, 0, -0.6],
      [0, 0, 0.05],
      [1.6, -60, -0.8, 0xd8a35a],
      [1.6, 60, -0.8, 0x7d8f45],
      [1.6, 180, -0.8, 0xffffff],
    ],
    available: true,
  },
  {
    id: 'dish-chocolate-cake',
    name: 'Chocolate cake',
    price: 220,
    category: 'Desserts',
    tags: 'sweet chocolate dessert',
    shape: 'cake',
    color: 0x5a2f1d,
    description: 'Rich layers with dark chocolate cream',
    ingredients: 'Dark chocolate,Flour,Cocoa,Butter,Cream,Cherry',
    fallKinds: 'choc cherry',
    anchors: [
      [1.3, 0, 0.3],
      [1.3, 0, -0.25],
      [1.3, 0, -0.95],
      [1.3, 0, -0.6],
      [0, 0, 0.55],
      [0, 0, 1.1],
    ],
    available: true,
  },
  {
    id: 'dish-strawberry-donut',
    name: 'Strawberry donut',
    price: 120,
    category: 'Desserts',
    tags: 'sweet dessert snack',
    shape: 'donut',
    color: 0xf06c93,
    description: 'Soft donut with pink glaze',
    ingredients: 'Flour,Yeast,Butter,Strawberry glaze,Sprinkles',
    fallKinds: 'berry donut',
    anchors: [
      [1.4, 0, -0.65],
      [1.4, -75, -0.5],
      [1.4, 75, -0.5],
      [0.9, 0, 0.1],
      [1, 180, 0.25, 0xffd23f],
    ],
    available: true,
  },
];

export function generateDefaultAnchors(ingredientCount: number): [number, number, number][] {
  const count = Math.max(1, ingredientCount);
  return Array.from({length: count}, (_, idx) => {
    const t = count === 1 ? 0 : idx / (count - 1);
    const height = -0.85 + t * 1.9;
    return [1.35, 0, Number(height.toFixed(2))];
  });
}

export function applyTheme(category: Category): void {
  const values = THEME_MAP[category] ?? THEME_MAP.Food;
  const keys = ['--t0', '--bg', '--ink', '--jam'];
  keys.forEach((key, idx) => {
    document.documentElement.style.setProperty(key, values[idx]);
  });
}

export function numberToHex(num: number): string {
  return '#' + Math.max(0, Math.min(0xffffff, Math.round(num))).toString(16).padStart(6, '0');
}

export function hexToNumber(hex: string): number {
  const parsed = parseInt(hex.replace('#', ''), 16);
  return Number.isNaN(parsed) ? 0x5c8a2e : parsed;
}

export type ShopId = 'tea-coffee' | 'pizza-snacks' | 'burgers-more';

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  categoryId: string;
  shopId: ShopId;
  description?: string;
  servingSize?: string;
  isJain?: boolean;
  image?: string;
}

export interface MenuCategory {
  id: string;
  name: string;
  shopId: ShopId;
  iconKey:
    | 'tea'
    | 'coffee'
    | 'cold-coffee'
    | 'ice-tea'
    | 'cooler'
    | 'lassi'
    | 'juice'
    | 'shake'
    | 'ice-cream'
    | 'dessert'
    | 'gathiya'
    | 'gujarati'
    | 'khichdi'
    | 'paratha'
    | 'pizza'
    | 'garlic-bread'
    | 'samosa'
    | 'titbits'
    | 'puff'
    | 'sandwich'
    | 'top-sandwich'
    | 'burger'
    | 'fries'
    | 'wrap'
    | 'pasta'
    | 'chinese'
    | 'maggi';
  image: string;
  items: MenuItem[];
}

export interface ShopMenuGroup {
  id: ShopId;
  stopIndex: 0 | 1 | 2;
  name: string;
  shortLabel: string;
  kicker: string;
  headlinePrefix: string;
  subtitle: string;
  heroImage: string;
  /** Category IDs featured on the physical 3D menu boards inside the shop (2 or 3 panels) */
  featuredBoardCategoryIds: string[];
  categories: MenuCategory[];
}

const CATEGORY_IMAGES: Record<MenuCategory['iconKey'], string> = {
  tea: '/images/menu/menu_masala_chai.jpg',
  coffee: '/images/menu/menu_artisan_coffee.jpg',
  'cold-coffee': '/images/menu/menu_artisan_coffee.jpg',
  'ice-tea': '/images/menu/menu_coolers_shakes.jpg',
  cooler: '/images/menu/menu_coolers_shakes.jpg',
  lassi: '/images/menu/menu_coolers_shakes.jpg',
  juice: '/images/menu/menu_coolers_shakes.jpg',
  shake: '/images/menu/menu_coolers_shakes.jpg',
  'ice-cream': '/images/menu/menu_coolers_shakes.jpg',
  dessert: '/images/menu/menu_coolers_shakes.jpg',
  gathiya: '/images/menu/menu_gujarati_farsan.jpg',
  gujarati: '/images/menu/menu_gujarati_farsan.jpg',
  khichdi: '/images/menu/menu_gujarati_farsan.jpg',
  paratha: '/images/menu/menu_gujarati_farsan.jpg',
  pizza: '/images/menu/menu_woodfired_pizza.jpg',
  'garlic-bread': '/images/menu/menu_woodfired_pizza.jpg',
  samosa: '/images/menu/menu_samosa_snacks.jpg',
  titbits: '/images/menu/menu_samosa_snacks.jpg',
  puff: '/images/menu/menu_samosa_snacks.jpg',
  sandwich: '/images/menu/menu_grilled_sandwich.jpg',
  'top-sandwich': '/images/menu/menu_grilled_sandwich.jpg',
  burger: '/images/menu/menu_craft_burger.jpg',
  fries: '/images/menu/menu_craft_burger.jpg',
  wrap: '/images/menu/menu_pasta_maggi.jpg',
  pasta: '/images/menu/menu_pasta_maggi.jpg',
  chinese: '/images/menu/menu_pasta_maggi.jpg',
  maggi: '/images/menu/menu_pasta_maggi.jpg',
};

/**
 * Helper to construct strongly-typed menu categories cleanly without repetition.
 */
function makeCategory(
  shopId: ShopId,
  id: string,
  name: string,
  iconKey: MenuCategory['iconKey'],
  rawItems: Array<{
    name: string;
    price: number;
    description?: string;
    servingSize?: string;
    isJain?: boolean;
  }>
): MenuCategory {
  const categoryImage = CATEGORY_IMAGES[iconKey];
  return {
    id,
    name,
    shopId,
    iconKey,
    image: categoryImage,
    items: rawItems.map((item, idx) => ({
      id: `${id}-${idx + 1}`,
      name: item.name,
      price: item.price,
      categoryId: id,
      shopId,
      description: item.description,
      servingSize: item.servingSize,
      isJain: item.isJain,
      image: categoryImage,
    })),
  };
}

/**
 * Centralized TeaStreet Café Menu Data Source.
 * Drives both the physical 3D shop menu boards and the interactive HTML menu panels.
 * Hot Tea, Hot Coffee, and Cold Coffee preserve the exact items, notes, and INR prices
 * shown on the TeaStreet reference boards.
 */
export const SHOPS_MENU_DATA: ShopMenuGroup[] = [
  // ============================================================================
  // SHOP 01 — TEA & COFFEE (10 Categories)
  // ============================================================================
  {
    id: 'tea-coffee',
    stopIndex: 0,
    name: 'Tea & Coffee',
    shortLabel: 'Tea & Coffee',
    kicker: 'TEA & COFFEE',
    headlinePrefix: 'Our Tea & Coffee',
    subtitle: 'A perfect cup for every mood.',
    heroImage: '/images/menu/menu_masala_chai.jpg',
    featuredBoardCategoryIds: ['hot-tea', 'hot-coffee', 'cold-coffee'],
    categories: [
      makeCategory('tea-coffee', 'hot-tea', 'Hot Tea', 'tea', [
        { name: 'Traditional Half Tea', price: 25, description: 'No Extra Cup', isJain: true },
        { name: 'Traditional Full Tea', price: 50, description: 'Only 1 Cup Extra', isJain: true },
        { name: 'Masala Tea', price: 55, description: 'Only 1 Cup Extra', isJain: true },
        { name: 'Ginger Phudina Tea', price: 55, description: 'Only 1 Cup Extra' },
        { name: 'Elaichi Tea', price: 55, description: 'Only 1 Cup Extra', isJain: true },
        { name: 'Ginger Tea', price: 55, description: 'Only 1 Cup Extra' },
        { name: 'Black Tea', price: 45, description: 'Only 1 Cup Extra', isJain: true },
        { name: 'Lemon Ginger Honey Tea', price: 65, description: 'Served Hot' },
        { name: 'Green Tea', price: 60, description: 'Served Hot', isJain: true },
        { name: 'Rajwadi Chai', price: 75, description: 'Kesar & Dry Fruit Infusion', isJain: true },
      ]),
      makeCategory('tea-coffee', 'hot-coffee', 'Hot Coffee', 'coffee', [
        { name: 'Nescafe', price: 50, isJain: true },
        { name: 'Cappuccino', price: 95, isJain: true },
        { name: 'Choco Mocha', price: 95, isJain: true },
        { name: 'Hazelnut Coffee', price: 95, isJain: true },
        { name: 'Vanila Coffee', price: 95, isJain: true },
        { name: 'Cafe Latte', price: 95, isJain: true },
        { name: 'Americano', price: 85, isJain: true },
        { name: 'Hot Chocolate', price: 110, isJain: true },
      ]),
      makeCategory('tea-coffee', 'cold-coffee', 'Cold Coffee', 'cold-coffee', [
        { name: 'Cold Coffee', price: 120, isJain: true },
        { name: 'Mocha Cold Coffee', price: 120, isJain: true },
        { name: 'Hazelnut Coffee', price: 140, isJain: true },
        { name: 'French Vanilla', price: 140, isJain: true },
        { name: 'Cadbury Cold Coffee', price: 140, isJain: true },
        { name: 'Cold Coffee with Ice Cream', price: 150, isJain: true },
        { name: 'Brownie Cold Coffee', price: 165, isJain: true },
      ]),
      makeCategory('tea-coffee', 'ice-tea', 'Ice Tea', 'ice-tea', [
        { name: 'Lemon Ice Tea', price: 110, servingSize: '300 ml', isJain: true },
        { name: 'Peach Ice Tea', price: 120, servingSize: '300 ml', isJain: true },
        { name: 'Green Apple Ice Tea', price: 120, servingSize: '300 ml', isJain: true },
        { name: 'Strawberry Ice Tea', price: 125, servingSize: '300 ml', isJain: true },
        { name: 'Mint Lemon Ice Tea', price: 115, servingSize: '300 ml', isJain: true },
      ]),
      makeCategory('tea-coffee', 'cooler', 'Cooler', 'cooler', [
        { name: 'Classic Mint Mojito', price: 120, servingSize: '300 ml', isJain: true },
        { name: 'Blue Lagoon', price: 130, servingSize: '300 ml', isJain: true },
        { name: 'Watermelon Cooler', price: 130, servingSize: '300 ml', isJain: true },
        { name: 'Kala Khatta Cooler', price: 120, servingSize: '300 ml', isJain: true },
        { name: 'Fresh Lime Soda', price: 80, description: 'Sweet / Salted / Mix', isJain: true },
        { name: 'Jeera Masala Soda', price: 85, servingSize: '300 ml', isJain: true },
      ]),
      makeCategory('tea-coffee', 'lassi-curd', 'Lassi & Curd', 'lassi', [
        { name: 'Sweet Punjabi Lassi', price: 110, servingSize: '300 ml', isJain: true },
        { name: 'Rose Lassi', price: 120, servingSize: '300 ml', isJain: true },
        { name: 'Mango Lassi', price: 130, servingSize: '300 ml', isJain: true },
        { name: 'Dry Fruit Rajwadi Lassi', price: 150, servingSize: '300 ml', isJain: true },
        { name: 'Masala Chaas', price: 50, servingSize: '250 ml', isJain: true },
        { name: 'Plain Curd Bowl', price: 65, isJain: true },
      ]),
      makeCategory('tea-coffee', 'juice', 'Juice', 'juice', [
        { name: 'Fresh Watermelon Juice', price: 110, servingSize: '300 ml', isJain: true },
        { name: 'Fresh Pineapple Juice', price: 120, servingSize: '300 ml', isJain: true },
        { name: 'Mosambi Juice', price: 120, servingSize: '300 ml', isJain: true },
        { name: 'Orange Juice', price: 130, servingSize: '300 ml', isJain: true },
        { name: 'Pomegranate Juice', price: 150, servingSize: '300 ml', isJain: true },
      ]),
      makeCategory('tea-coffee', 'thickshake', 'Thickshake', 'shake', [
        { name: 'KitKat Thickshake', price: 165, servingSize: '300 ml', isJain: true },
        { name: 'Oreo Crumble Thickshake', price: 165, servingSize: '300 ml', isJain: true },
        { name: 'Belgian Chocolate Thickshake', price: 180, servingSize: '300 ml', isJain: true },
        { name: 'Brownie Fudge Thickshake', price: 190, servingSize: '300 ml', isJain: true },
        { name: 'Strawberry Cream Thickshake', price: 160, servingSize: '300 ml', isJain: true },
        { name: 'Kesar Pista Thickshake', price: 185, servingSize: '300 ml', isJain: true },
      ]),
      makeCategory('tea-coffee', 'ice-cream', 'Ice Cream', 'ice-cream', [
        { name: 'Vanilla Scoop', price: 70, servingSize: '2 Scoops', isJain: true },
        { name: 'Butterscotch Scoop', price: 85, servingSize: '2 Scoops', isJain: true },
        { name: 'Belgian Dark Chocolate', price: 105, servingSize: '2 Scoops', isJain: true },
        { name: 'American Nuts', price: 110, servingSize: '2 Scoops', isJain: true },
        { name: 'Rajbhog Scoop', price: 115, servingSize: '2 Scoops', isJain: true },
      ]),
      makeCategory('tea-coffee', 'desserts', 'Desserts', 'dessert', [
        { name: 'Walnut Chocolate Brownie', price: 120, isJain: true },
        { name: 'Sizzling Brownie with Ice Cream', price: 195, isJain: true },
        { name: 'Choco Lava Cake', price: 130, isJain: true },
        { name: 'Gulab Jamun with Vanilla', price: 135, servingSize: '2 Pcs', isJain: true },
        { name: 'Classic Belgian Waffle', price: 160, isJain: true },
      ]),
    ],
  },

  // ============================================================================
  // SHOP 02 — PIZZA & SNACKS (9 Categories)
  // ============================================================================
  {
    id: 'pizza-snacks',
    stopIndex: 1,
    name: 'Pizza & Snacks',
    shortLabel: 'Pizza & Snacks',
    kicker: 'PIZZA & SNACKS',
    headlinePrefix: 'Our Pizza & Snacks',
    subtitle: 'Crisp bites, oven-fresh pizzas, and warm comfort.',
    heroImage: '/images/menu/menu_woodfired_pizza.jpg',
    featuredBoardCategoryIds: ['pizza', 'garlic-bread', 'gujarati-snacks'],
    categories: [
      makeCategory('pizza-snacks', 'gathiya-jalebi', 'Gathiya & Jalebi', 'gathiya', [
        { name: 'Vanela Gathiya', price: 90, servingSize: '150 gm', description: 'Served with Papaya Sambharo & Fried Chilli', isJain: true },
        { name: 'Fafda Gathiya', price: 100, servingSize: '150 gm', description: 'Served with Besan Kadhi & Sambharo', isJain: true },
        { name: 'Desi Ghee Jalebi', price: 110, servingSize: '150 gm', isJain: true },
        { name: 'Kesar Jalebi', price: 125, servingSize: '150 gm', isJain: true },
        { name: 'Fafda Jalebi Combo', price: 185, description: '150 gm Fafda + 100 gm Ghee Jalebi', isJain: true },
      ]),
      makeCategory('pizza-snacks', 'gujarati-snacks', 'Gujarati Snacks', 'gujarati', [
        { name: 'Khaman Dhokla', price: 80, servingSize: '150 gm', isJain: true },
        { name: 'Nylon Khaman', price: 85, servingSize: '150 gm', isJain: true },
        { name: 'Methi Thepla', price: 95, servingSize: '4 Pcs', description: 'Served with Curd & Pickle', isJain: true },
        { name: 'Batata Poha', price: 75, description: 'Topped with Sev & Lemon' },
        { name: 'Khandvi', price: 95, servingSize: '150 gm', isJain: true },
        { name: 'Handvo Slice', price: 115, description: 'Crisp Lentil Cake with Green Chutney', isJain: true },
      ]),
      makeCategory('pizza-snacks', 'khichdi', 'Khichdi', 'khichdi', [
        { name: 'Classic Dal Khichdi', price: 150, description: 'Served with Curd & Roasted Papad', isJain: true },
        { name: 'Tadka Masala Khichdi', price: 175, description: 'Ghee Tempered with Spices', isJain: true },
        { name: 'Kathiyawadi Vaghareli Khichdi', price: 185, description: 'Served with Kadhi' },
        { name: 'Butter Cheese Khichdi', price: 205, isJain: true },
        { name: 'Palak Garlic Khichdi', price: 195 },
      ]),
      makeCategory('pizza-snacks', 'stuffed-paratha', 'Stuffed Paratha', 'paratha', [
        { name: 'Aloo Paratha', price: 120, description: 'Served with Curd, Butter & Pickle' },
        { name: 'Paneer Paratha', price: 155, description: 'Served with Curd & Butter', isJain: true },
        { name: 'Cheese Chilli Paratha', price: 165, isJain: true },
        { name: 'Mix Veg Paratha', price: 145, description: 'Served with Curd & Pickle' },
        { name: 'Gobi Masala Paratha', price: 135 },
      ]),
      makeCategory('pizza-snacks', 'pizza', 'Pizza', 'pizza', [
        { name: 'Margherita Pizza', price: 195, servingSize: '8 inch', isJain: true },
        { name: 'Double Cheese Margherita', price: 235, servingSize: '8 inch', isJain: true },
        { name: 'Farmhouse Fresh Pizza', price: 255, servingSize: '8 inch', isJain: true },
        { name: 'Tandoori Paneer Pizza', price: 285, servingSize: '8 inch', isJain: true },
        { name: 'Peri-Peri Veg Pizza', price: 275, servingSize: '8 inch' },
        { name: 'Mexican Jalapeno Pizza', price: 270, servingSize: '8 inch', isJain: true },
        { name: 'TeaStreet Special Loaded Pizza', price: 310, servingSize: '8 inch', isJain: true },
      ]),
      makeCategory('pizza-snacks', 'garlic-bread', 'Garlic Bread', 'garlic-bread', [
        { name: 'Classic Cheese Garlic Bread', price: 145, servingSize: '4 Pcs' },
        { name: 'Chilli Cheese Garlic Bread', price: 155, servingSize: '4 Pcs' },
        { name: 'Supreme Stuffed Garlic Bread', price: 185, description: 'Sweet Corn, Jalapeno & Mozzarella' },
        { name: 'Exotic Cheese Pull Bread', price: 175, servingSize: '4 Pcs', isJain: true },
        { name: 'Jain Herb Cheese Toast', price: 150, servingSize: '4 Pcs', isJain: true },
      ]),
      makeCategory('pizza-snacks', 'samosa', 'Samosa', 'samosa', [
        { name: 'Punjabi Samosa', price: 60, servingSize: '2 Pcs', description: 'Served with Tamarind & Mint Chutney' },
        { name: 'Chinese Noodle Samosa', price: 85, servingSize: '2 Pcs' },
        { name: 'Cheese Corn Samosa', price: 95, servingSize: '4 Mini Pcs', isJain: true },
        { name: 'Jain Raw Banana Samosa', price: 70, servingSize: '2 Pcs', isJain: true },
        { name: 'Samosa Chaat', price: 110, description: 'Curd, Sev, Sweet & Spicy Chutneys' },
      ]),
      makeCategory('pizza-snacks', 'tit-bits', 'Tit-Bits', 'titbits', [
        { name: 'Maska Bun', price: 45, isJain: true },
        { name: 'Jam Maska Bun', price: 55, isJain: true },
        { name: 'Cheese Maska Bun', price: 75, isJain: true },
        { name: 'Butter Toast', price: 55, servingSize: '2 Slices', isJain: true },
        { name: 'Masala Khakhra', price: 65, servingSize: '4 Pcs', isJain: true },
        { name: 'Roasted Cheese Nachos', price: 165, description: 'Served with Salsa & Cheese Dip', isJain: true },
      ]),
      makeCategory('pizza-snacks', 'puff', 'Puff', 'puff', [
        { name: 'Classic Veg Puff', price: 40 },
        { name: 'Cheese Veg Puff', price: 65 },
        { name: 'Sev Sing Puff', price: 60, description: 'Crisp Masala Peanuts & Nylon Sev' },
        { name: 'Schezwan Cheese Puff', price: 75 },
        { name: 'Paneer Tandoori Puff', price: 85, isJain: true },
        { name: 'Jain Cheese Mayo Puff', price: 70, isJain: true },
      ]),
    ],
  },

  // ============================================================================
  // SHOP 03 — BURGERS & MORE (8 Categories)
  // ============================================================================
  {
    id: 'burgers-more',
    stopIndex: 2,
    name: 'Burgers & More',
    shortLabel: 'Burgers & More',
    kicker: 'BURGERS & MORE',
    headlinePrefix: 'Our Burgers & More',
    subtitle: 'Crafted burgers, loaded sandwiches, and late-night favourites.',
    heroImage: '/images/menu/menu_craft_burger.jpg',
    featuredBoardCategoryIds: ['burger', 'sandwich'],
    categories: [
      makeCategory('burgers-more', 'sandwich', 'Sandwich', 'sandwich', [
        { name: 'Veg Butter Sandwich', price: 85, description: 'Classic sandwich with butter.', isJain: true },
        { name: 'Aloo Matar Grilled Sandwich', price: 115, description: 'Spiced potato & peas grilled to perfection.' },
        { name: 'Veg Cheese Grilled Sandwich', price: 135, description: 'Loaded with veggies and melted cheese.', isJain: true },
        { name: 'Bombay Masala Grill', price: 140, description: 'Mumbai-style tangy masala sandwich.' },
        { name: 'Cheese Chilli Toast', price: 130, description: 'Cheesy toast with a spicy twist.', isJain: true },
        { name: 'Masala Grilled Sandwich', price: 80, description: 'Toasted spiced potato masala sandwich.' },
        { name: 'Cheese Masala Grilled', price: 110, description: 'Spiced potato masala topped with melted cheese.' },
        { name: 'Vegetable Sandwich', price: 90, description: 'Fresh garden vegetables & house chutney.', isJain: true },
        { name: 'Cheese Veg. Grilled', price: 135, description: 'Crisp grilled garden vegetables & cheese.', isJain: true },
        { name: 'Club Grilled Sandwich', price: 170, description: 'Triple-layer toasted café club sandwich.' },
        { name: 'Chocolate Grill Sandwich', price: 125, description: 'Warm melted dark chocolate toast.', isJain: true },
      ]),
      makeCategory('burgers-more', 'top-loaded-sandwich', 'Top Loaded Sandwich', 'top-sandwich', [
        { name: '3-Layer Club Cheese Grill', price: 195, isJain: true },
        { name: 'Tandoori Paneer Loaded Grill', price: 215, isJain: true },
        { name: 'Mexican Salsa Top Loaded', price: 210, isJain: true },
        { name: 'Peri-Peri Corn Cheese Melt', price: 205, isJain: true },
        { name: 'TeaStreet Signature Bahubali Grill', price: 245, description: '3-Tier Double Cheese & Herb Dressing' },
      ]),
      makeCategory('burgers-more', 'burger', 'Burgers', 'burger', [
        { name: 'Veg. Burger', price: 80, description: 'Crispy vegetable patty with fresh greens & mayo.', isJain: true },
        { name: 'Cheese Burger', price: 110, description: 'Toasted bun with melted cheddar & crispy patty.', isJain: true },
        { name: 'Mexican Spice Burger', price: 130, description: 'Zesty salsa, jalapenos & spiced herb patty.' },
        { name: 'Double Decker Burger', price: 160, description: 'Stacked twin patties with double cheese & sauce.' },
        { name: 'Veg. Cheese Burger', price: 130, description: 'Garden vegetable patty layered with creamy cheese.', isJain: true },
      ]),
      makeCategory('burgers-more', 'fries-faralis', "Fries & Farali's", 'fries', [
        { name: 'Classic Salted French Fries', price: 105 },
        { name: 'Peri-Peri Masala Fries', price: 125 },
        { name: 'Cheesy Jalapeno Loaded Fries', price: 165 },
        { name: 'Farali Sabudana Vada', price: 110, servingSize: '4 Pcs', description: 'Served with Sweet Curd', isJain: true },
        { name: 'Farali Sabudana Khichdi', price: 120, isJain: true },
        { name: 'Farali Potato Wafers', price: 85, description: 'Rock Salt & Black Pepper' },
      ]),
      makeCategory('burgers-more', 'wraps', 'Wraps', 'wrap', [
        { name: 'Crispy Veg Tortilla Wrap', price: 145 },
        { name: 'Tandoori Paneer Tikka Wrap', price: 175, isJain: true },
        { name: 'Mexican Bean & Cheese Wrap', price: 165, isJain: true },
        { name: 'Peri-Peri Fries & Cheese Wrap', price: 160 },
        { name: 'Falafel Hummus Wrap', price: 180 },
      ]),
      makeCategory('burgers-more', 'pasta', 'Pasta', 'pasta', [
        { name: 'Creamy Alfredo White Sauce Pasta', price: 215, isJain: true },
        { name: 'Arrabbiata Red Sauce Pasta', price: 205, isJain: true },
        { name: 'Pink Rose Sauce Pasta', price: 225, isJain: true },
        { name: 'Baked Mac & Cheese', price: 245, isJain: true },
        { name: 'Pesto Basil Penne Pasta', price: 235, isJain: true },
      ]),
      makeCategory('burgers-more', 'chinese', 'Chinese', 'chinese', [
        { name: 'Veg Hakka Noodles', price: 165 },
        { name: 'Schezwan Hakka Noodles', price: 180 },
        { name: 'Veg Manchurian Dry', price: 170 },
        { name: 'Chilli Paneer Dry', price: 215, isJain: true },
        { name: 'Veg Fried Rice', price: 175 },
        { name: 'Chinese Bhel', price: 145 },
      ]),
      makeCategory('burgers-more', 'maggi', 'Maggi', 'maggi', [
        { name: 'Classic Masala Maggi', price: 75 },
        { name: 'Butter Veg Masala Maggi', price: 95 },
        { name: 'Cheese Loaded Maggi', price: 120 },
        { name: 'Tadka Double Masala Maggi', price: 110 },
        { name: 'Peri-Peri Cheese Maggi', price: 130 },
        { name: 'Schezwan Veg Maggi', price: 115 },
      ]),
    ],
  },
];

export function getShopById(id: ShopId): ShopMenuGroup {
  return (
    SHOPS_MENU_DATA.find((shop) => shop.id === id) ?? SHOPS_MENU_DATA[0]
  );
}

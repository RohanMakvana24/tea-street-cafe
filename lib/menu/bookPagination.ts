import {
  MenuCategory,
  MenuItem,
  ShopId,
  ShopMenuGroup,
} from '@/lib/data/menuData';

export interface EditorialPhotoMeta {
  src: string;
  alt: string;
  caption: string;
  featuredDishNames: string[];
}

export interface CategorySlice {
  categoryId: string;
  categoryName: string;
  shopId: ShopId;
  isContinuation: boolean;
  items: MenuItem[];
  image: string;
  photoCaption?: string;
}

export type MenuPageKind =
  | 'chapter-photo'
  | 'photo-and-menu'
  | 'menu-only'
  | 'colophon';

export interface MenuBookPage {
  id: string;
  pageNumber: number;
  kind: MenuPageKind;
  shopId: ShopId;
  shopName: string;
  shopSubtitle: string;
  shopIndex: number;
  isChapterOpener?: boolean;
  photo?: EditorialPhotoMeta;
  sections: CategorySlice[];
  primaryCategoryId?: string;
}

export interface MenuBookSpread {
  index: number;
  shopId: ShopId;
  shopName: string;
  left: MenuBookPage;
  right: MenuBookPage | null;
}

export interface MenuBookModel {
  pages: MenuBookPage[];
  spreads: MenuBookSpread[];
  shopToSpread: Record<ShopId, number>;
  shopToPage: Record<ShopId, number>;
  categoryToSpread: Record<string, number>;
  categoryToPage: Record<string, number>;
  totalItemCount: number;
}

/**
 * Maps each existing local image in /public/images/menu/ to editorial metadata
 * and ONLY the individual dishes that genuinely match what appears in that photograph.
 */
export const EDITORIAL_PHOTO_METADATA: Record<string, EditorialPhotoMeta> = {
  '/images/menu/menu_masala_chai.jpg': {
    src: '/images/menu/menu_masala_chai.jpg',
    alt: 'Steaming Indian masala chai in a black ceramic cup with whole cardamom, fresh ginger, and cinnamon',
    caption: 'House-brewed Masala Tea & spiced chai infusions served steaming hot',
    featuredDishNames: [
      'Masala Tea',
      'Traditional Full Tea',
      'Ginger Tea',
      'Elaichi Tea',
      'Rajwadi Chai',
    ],
  },
  '/images/menu/menu_artisan_coffee.jpg': {
    src: '/images/menu/menu_artisan_coffee.jpg',
    alt: 'Velvety hot cappuccino with rosetta latte art beside chilled chocolate-swirled cold coffee',
    caption: 'Velvety Cappuccino & signature chilled Cold Coffee',
    featuredDishNames: [
      'Cappuccino',
      'Cafe Latte',
      'Choco Mocha',
      'Cold Coffee',
      'Mocha Cold Coffee',
    ],
  },
  '/images/menu/menu_coolers_shakes.jpg': {
    src: '/images/menu/menu_coolers_shakes.jpg',
    alt: 'Mint lemon cooler, Belgian chocolate fudge thickshake, and walnut brownie with vanilla ice cream',
    caption: 'Classic Mint Mojito, Belgian Chocolate Thickshake & Sizzling Brownie',
    featuredDishNames: [
      'Classic Mint Mojito',
      'Lemon Ice Tea',
      'Belgian Chocolate Thickshake',
      'Brownie Fudge Thickshake',
      'Sizzling Brownie with Ice Cream',
      'Walnut Chocolate Brownie',
    ],
  },
  '/images/menu/menu_gujarati_farsan.jpg': {
    src: '/images/menu/menu_gujarati_farsan.jpg',
    alt: 'Crispy golden Gujarati fafda gathiya, saffron kesar jalebi, and soft khaman dhokla on stoneware',
    caption: 'Fafda Jalebi Combo, Kesar Jalebi & fresh Khaman Dhokla',
    featuredDishNames: [
      'Fafda Gathiya',
      'Kesar Jalebi',
      'Desi Ghee Jalebi',
      'Fafda Jalebi Combo',
      'Khaman Dhokla',
      'Nylon Khaman',
    ],
  },
  '/images/menu/menu_woodfired_pizza.jpg': {
    src: '/images/menu/menu_woodfired_pizza.jpg',
    alt: 'Oven-fresh artisan mozzarella and paneer pizza with basil alongside toasted cheesy garlic bread',
    caption: 'Oven-fresh Tandoori Paneer Pizza, Margherita & Cheese Garlic Bread',
    featuredDishNames: [
      'Margherita Pizza',
      'Double Cheese Margherita',
      'Tandoori Paneer Pizza',
      'Classic Cheese Garlic Bread',
      'Supreme Stuffed Garlic Bread',
    ],
  },
  '/images/menu/menu_samosa_snacks.jpg': {
    src: '/images/menu/menu_samosa_snacks.jpg',
    alt: 'Crispy Punjabi samosas, flaky bakery puff, and toasted butter maska bun with green mint chutney',
    caption: 'Punjabi Samosa, Classic Veg Puff & warm Maska Bun with mint chutney',
    featuredDishNames: [
      'Punjabi Samosa',
      'Classic Veg Puff',
      'Cheese Veg Puff',
      'Maska Bun',
      'Cheese Maska Bun',
    ],
  },
  '/images/menu/menu_grilled_sandwich.jpg': {
    src: '/images/menu/menu_grilled_sandwich.jpg',
    alt: 'Triple-layer Bombay masala cheese grilled club sandwich cut diagonally with mint chutney',
    caption: 'Bombay Masala Grill, Club Grilled & 3-Layer Top Loaded Sandwiches',
    featuredDishNames: [
      'Bombay Masala Grill',
      'Veg Cheese Grilled Sandwich',
      'Club Grilled Sandwich',
      '3-Layer Club Cheese Grill',
      'TeaStreet Signature Bahubali Grill',
    ],
  },
  '/images/menu/menu_craft_burger.jpg': {
    src: '/images/menu/menu_craft_burger.jpg',
    alt: 'Gourmet double-cheese crispy veggie burger in toasted sesame bun with golden peri-peri french fries',
    caption: 'Cheese Burger, Double Decker Burger & Peri-Peri Masala Fries',
    featuredDishNames: [
      'Veg. Burger',
      'Cheese Burger',
      'Double Decker Burger',
      'Classic Salted French Fries',
      'Peri-Peri Masala Fries',
    ],
  },
  '/images/menu/menu_pasta_maggi.jpg': {
    src: '/images/menu/menu_pasta_maggi.jpg',
    alt: 'Creamy Alfredo white sauce penne pasta beside a steaming ceramic bowl of masala Maggi noodles',
    caption: 'Creamy Alfredo White Sauce Pasta & Classic Masala Maggi',
    featuredDishNames: [
      'Creamy Alfredo White Sauce Pasta',
      'Classic Masala Maggi',
      'Butter Veg Masala Maggi',
      'Cheese Loaded Maggi',
    ],
  },
};

const EXACT_MATCHED_DISH_IMAGE = new Map<string, string>();
for (const [src, meta] of Object.entries(EDITORIAL_PHOTO_METADATA)) {
  for (const dishName of meta.featuredDishNames) {
    EXACT_MATCHED_DISH_IMAGE.set(dishName.toLowerCase(), src);
  }
}

/**
 * Returns a dish's exact matching photograph ONLY when the photo genuinely depicts
 * that specific dish (returns null otherwise so unrelated items never reuse mismatched imagery).
 */
export function getMatchedDishImage(itemName: string): string | null {
  return EXACT_MATCHED_DISH_IMAGE.get(itemName.toLowerCase()) ?? null;
}

function itemLineWeight(item: MenuItem): number {
  const hasSecondary = Boolean(item.description || item.servingSize);
  return hasSecondary ? 1.24 : 1.0;
}

/**
 * Builds the full magazine-style book directly from `SHOPS_MENU_DATA`.
 */
export function buildMenuBook(shops: ShopMenuGroup[]): MenuBookModel {
  type RawBookPage = Omit<MenuBookPage, 'pageNumber'>;
  const rawPages: RawBookPage[] = [];
  let totalItemCount = 0;

  if (shops.length === 0) {
    return {
      pages: [],
      spreads: [],
      shopToSpread: {} as Record<ShopId, number>,
      shopToPage: {} as Record<ShopId, number>,
      categoryToSpread: {},
      categoryToPage: {},
      totalItemCount: 0,
    };
  }

  shops.forEach((shop, shopIndex) => {
    if (rawPages.length % 2 === 1) {
      const prevShop = shops[Math.max(0, shopIndex - 1)];
      rawPages.push({
        id: `shop-${shop.id}-spacer`,
        kind: 'colophon',
        shopId: prevShop.id,
        shopName: prevShop.name,
        shopSubtitle: prevShop.subtitle,
        shopIndex: Math.max(0, shopIndex - 1),
        sections: [],
      });
    }

    const firstCategory = shop.categories[0];
    const heroPhoto =
      EDITORIAL_PHOTO_METADATA[shop.heroImage] ??
      EDITORIAL_PHOTO_METADATA[firstCategory?.image ?? ''];

    rawPages.push({
      id: `chapter-${shop.id}`,
      kind: 'chapter-photo',
      shopId: shop.id,
      shopName: shop.name,
      shopSubtitle: shop.subtitle,
      shopIndex,
      isChapterOpener: true,
      photo: heroPhoto,
      sections: [],
      primaryCategoryId: firstCategory?.id,
    });

    const seenPhotosInShop = new Set<string>([heroPhoto?.src ?? '']);
    let currentPage: RawBookPage | null = null;
    let currentWeight = 0;

    const pushCurrentPage = () => {
      if (currentPage && currentPage.sections.length > 0) {
        rawPages.push(currentPage);
      }
      currentPage = null;
      currentWeight = 0;
    };

    const startPage = (
      cat: MenuCategory,
      withPhoto: EditorialPhotoMeta | undefined
    ): RawBookPage => {
      pushCurrentPage();
      const nextPage: RawBookPage = {
        id: `page-${shop.id}-${cat.id}-${rawPages.length}`,
        kind: withPhoto ? 'photo-and-menu' : 'menu-only',
        shopId: shop.id,
        shopName: shop.name,
        shopSubtitle: shop.subtitle,
        shopIndex,
        photo: withPhoto,
        sections: [],
        primaryCategoryId: cat.id,
      };
      currentPage = nextPage;
      currentWeight = withPhoto ? 3.15 : 0;
      return nextPage;
    };

    const MAX_PAGE_WEIGHT = 7.4;
    const CATEGORY_HEADER_WEIGHT = 1.3;
    let isFirstCategoryInShop = true;

    for (const cat of shop.categories) {
      totalItemCount += cat.items.length;

      const photoMeta = EDITORIAL_PHOTO_METADATA[cat.image];
      const deferToLaterMatchingCategory =
        (isFirstCategoryInShop && cat.image !== heroPhoto?.src) ||
        (cat.id === 'wraps' && cat.image === '/images/menu/menu_pasta_maggi.jpg');

      const shouldFeaturePhoto =
        Boolean(photoMeta) &&
        !seenPhotosInShop.has(cat.image) &&
        !deferToLaterMatchingCategory;

      isFirstCategoryInShop = false;

      if (shouldFeaturePhoto && photoMeta) {
        seenPhotosInShop.add(cat.image);
        startPage(cat, photoMeta);
      } else if (!currentPage) {
        startPage(cat, undefined);
      } else {
        const previewWeight =
          CATEGORY_HEADER_WEIGHT +
          cat.items
            .slice(0, Math.min(2, cat.items.length))
            .reduce((sum, item) => sum + itemLineWeight(item), 0);
        if (currentWeight + previewWeight > MAX_PAGE_WEIGHT) {
          startPage(cat, undefined);
        }
      }

      let offset = 0;
      let isContinuation = false;

      while (offset < cat.items.length) {
        let activePage: RawBookPage = currentPage ?? startPage(cat, undefined);

        const headerCost = isContinuation ? 1.05 : CATEGORY_HEADER_WEIGHT;
        const available = MAX_PAGE_WEIGHT - currentWeight - headerCost;

        const firstTwoCost = cat.items
          .slice(offset, offset + Math.min(2, cat.items.length - offset))
          .reduce((sum, item) => sum + itemLineWeight(item), 0);

        if (activePage.sections.length > 0 && available < firstTwoCost) {
          activePage = startPage(cat, undefined);
        }

        const sliceItems: MenuItem[] = [];
        let used = isContinuation ? 1.05 : CATEGORY_HEADER_WEIGHT;

        while (offset < cat.items.length) {
          const item = cat.items[offset];
          const w = itemLineWeight(item);
          if (
            sliceItems.length > 0 &&
            currentWeight + used + w > MAX_PAGE_WEIGHT
          ) {
            break;
          }
          sliceItems.push(item);
          used += w;
          offset += 1;
        }

        activePage.sections.push({
          categoryId: cat.id,
          categoryName: cat.name,
          shopId: shop.id,
          isContinuation,
          items: sliceItems,
          image: cat.image,
        });
        currentWeight += used;

        if (offset < cat.items.length) {
          isContinuation = true;
          startPage(cat, undefined);
        }
      }
    }

    pushCurrentPage();
  });

  if (rawPages.length % 2 === 1) {
    const lastShop = shops[shops.length - 1];
    rawPages.push({
      id: 'closing-colophon',
      kind: 'colophon',
      shopId: lastShop.id,
      shopName: lastShop.name,
      shopSubtitle: lastShop.subtitle,
      shopIndex: shops.length - 1,
      sections: [],
    });
  }

  const pages: MenuBookPage[] = rawPages.map((p, idx) => ({
    ...p,
    pageNumber: idx + 1,
  }));

  const spreads: MenuBookSpread[] = [];
  for (let i = 0; i < pages.length; i += 2) {
    const left = pages[i];
    const right = pages[i + 1] ?? null;
    spreads.push({
      index: spreads.length,
      shopId: left.shopId,
      shopName: left.shopName,
      left,
      right,
    });
  }

  const shopToSpread = {} as Record<ShopId, number>;
  const shopToPage = {} as Record<ShopId, number>;
  const categoryToSpread: Record<string, number> = {};
  const categoryToPage: Record<string, number> = {};

  pages.forEach((page, pageIdx) => {
    const spreadIdx = Math.floor(pageIdx / 2);
    if (page.isChapterOpener && shopToPage[page.shopId] === undefined) {
      shopToPage[page.shopId] = pageIdx;
      shopToSpread[page.shopId] = spreadIdx;
    }
    for (const sec of page.sections) {
      if (categoryToPage[sec.categoryId] === undefined) {
        categoryToPage[sec.categoryId] = pageIdx;
        categoryToSpread[sec.categoryId] = spreadIdx;
      }
    }
  });

  return {
    pages,
    spreads,
    shopToSpread,
    shopToPage,
    categoryToSpread,
    categoryToPage,
    totalItemCount,
  };
}

export type PhysicalSheetFace =
  | { kind: 'front-cover' }
  | { kind: 'back-cover' }
  | {
      kind: 'page';
      page: MenuBookPage;
      side: 'left' | 'right';
      spreadFeaturedPhotos: string[];
    };

export interface PhysicalBookSheet {
  sheetIndex: number;
  front: PhysicalSheetFace;
  back: PhysicalSheetFace;
}

/**
 * Converts paginated editorial spreads into physical double-sided 3D sheets:
 * - State 0: Closed Front Cover (Sheet 0 front)
 * - State s + 1 (1..spreads.length): Spread s (Sheet s back on Left, Sheet s+1 front on Right)
 * - State spreads.length + 1: Closed Back Cover (Last sheet back)
 */
export function buildPhysicalSheets(book: MenuBookModel): PhysicalBookSheet[] {
  const spreads = book.spreads;
  if (spreads.length === 0) return [];

  const spreadPhotos = (sIdx: number): string[] => {
    const sp = spreads[sIdx];
    if (!sp) return [];
    const list: string[] = [];
    if (sp.left.photo?.src) list.push(sp.left.photo.src);
    if (sp.right?.photo?.src) list.push(sp.right.photo.src);
    return list;
  };

  const sheets: PhysicalBookSheet[] = [];
  const totalSheets = spreads.length + 1;

  for (let i = 0; i < totalSheets; i++) {
    const front: PhysicalSheetFace =
      i === 0
        ? { kind: 'front-cover' }
        : spreads[i - 1]?.right
          ? {
              kind: 'page',
              page: spreads[i - 1].right!,
              side: 'right',
              spreadFeaturedPhotos: spreadPhotos(i - 1),
            }
          : { kind: 'back-cover' };

    const back: PhysicalSheetFace =
      i === totalSheets - 1
        ? { kind: 'back-cover' }
        : {
            kind: 'page',
            page: spreads[i].left,
            side: 'left',
            spreadFeaturedPhotos: spreadPhotos(i),
          };

    sheets.push({
      sheetIndex: i,
      front,
      back,
    });
  }

  return sheets;
}


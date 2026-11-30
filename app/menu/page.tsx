import React from 'react';
import { SHOPS_MENU_DATA, ShopId } from '@/lib/data/menuData';
import { TEASTREET_LOCATION } from '@/lib/data/locationData';
import { MenuBookExperience } from '@/components/menu/MenuBookExperience';

interface MenuPageProps {
  searchParams?: Promise<{
    open?: string;
    section?: string;
  }>;
}

const VALID_SHOP_IDS = new Set<ShopId>([
  'tea-coffee',
  'pizza-snacks',
  'burgers-more',
]);

export default async function MenuPage({ searchParams }: MenuPageProps) {
  const params = searchParams ? await searchParams : undefined;
  const initialOpen = params?.open === '1' || params?.open === 'true';
  const requestedSection = params?.section as ShopId | undefined;
  const initialShopId =
    requestedSection && VALID_SHOP_IDS.has(requestedSection)
      ? requestedSection
      : undefined;

  return (
    <MenuBookExperience
      shops={SHOPS_MENU_DATA}
      whatsappHref={TEASTREET_LOCATION.whatsappHref}
      initialOpen={initialOpen}
      initialShopId={initialShopId}
    />
  );
}

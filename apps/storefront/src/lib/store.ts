'use client';

import type { BrandCode, ColourCode, GarmentType, SizeCode } from '@platform/types';
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartItem {
  brand: BrandCode;
  section: 'men' | 'women';
  slug: string;
  name: string;
  garment: GarmentType;
  colour: ColourCode;
  size: SizeCode;
  quantity: number;
  /** Shown only until the server quote arrives. */
  price: number;
  designId?: string;
  preview?: string;
  photo?: string;
}

export const lineKey = (i: Pick<CartItem, 'section' | 'slug' | 'colour' | 'size' | 'designId'>) =>
  [i.section, i.slug, i.colour, i.size, i.designId ?? ''].join('|');

/** What the server needs to price a line. No amounts are ever sent. */
export const toRequest = (i: CartItem) => ({
  brand: i.section, slug: i.slug, colour: i.colour, size: i.size, quantity: i.quantity, designId: i.designId,
});

interface Shop {
  items: CartItem[];
  wishlist: string[];
  open: boolean;
  add: (item: CartItem) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
  toggleWish: (id: string) => void;
}

export const useShop = create<Shop>()(
  persist(
    (set) => ({
      items: [],
      wishlist: [],
      open: false,
      add: (item) =>
        set((s) => {
          const key = lineKey(item);
          const existing = s.items.find((i) => lineKey(i) === key);
          return {
            open: true,
            items: existing
              ? s.items.map((i) => (lineKey(i) === key ? { ...i, quantity: Math.min(10, i.quantity + item.quantity) } : i))
              : [...s.items, item],
          };
        }),
      setQuantity: (key, quantity) => set((s) => ({ items: s.items.map((i) => (lineKey(i) === key ? { ...i, quantity: Math.max(1, Math.min(10, quantity)) } : i)) })),
      remove: (key) => set((s) => ({ items: s.items.filter((i) => lineKey(i) !== key) })),
      clear: () => set({ items: [] }),
      setOpen: (open) => set({ open }),
      toggleWish: (id) => set((s) => ({ wishlist: s.wishlist.includes(id) ? s.wishlist.filter((w) => w !== id) : [...s.wishlist, id] })),
    }),
    { name: 'rm-shop', partialize: (s) => ({ items: s.items, wishlist: s.wishlist }) },
  ),
);

/** Avoids rendering stored state before the browser has loaded it. */
export function useReady() {
  const [ready, setReady] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration flag
  useEffect(() => setReady(true), []);
  return ready;
}

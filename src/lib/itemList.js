import { useEffect, useState } from 'react';
import { dataStore } from '../app/utils/dataStore';

// Units offered everywhere; any other can be typed and is remembered (the database allows 10 letters)
export const UNITS = ['Pcs', 'Than', 'Mtr', 'Kg', 'Box', 'Set', 'Pair', 'Dozen', 'Roll', 'Bundle', 'Bag', 'Ltr'];
export const DEFAULT_UNIT = 'Pcs';
export const MAX_UNIT_LENGTH = 10;

// Distinct non-empty names, ignoring case; the first spelling wins
export function distinct(names) {
  const seen = new Map();
  names.forEach((n) => {
    const name = String(n || '').trim();
    if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
  });
  return [...seen.values()];
}

export const sameText = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

export const groupsOf = (items) => distinct(items.map((i) => i.group)).sort((a, b) => a.localeCompare(b));
export const unitsOf = (items) => distinct([...UNITS, ...items.map((i) => i.unit)]);

// The saved items, loaded once when a form opens
export function useItemList() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let isMounted = true;
    dataStore.items.getAll().then((list) => { if (isMounted) setItems(list); });
    return () => { isMounted = false; };
  }, []);
  return items;
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import * as remote from '../../lib/db/index.js';
import { supabase } from '../../lib/supabase';

// Business records (parties, ledgers, invoices, returns, payments, settlements) live in the Supabase database
// (src/lib/db), and so do orders, expenses, transporters and LRs. Only the signed-up profile stays on this device.
remote.setClient(supabase);

// Screens load lists without a try/catch; show the problem once and give them an empty list instead of hanging
let lastAlert = 0;
function fromDatabase(store, label) {
  return {
    getAll: async () => {
      try {
        return await store.getAll();
      } catch (e) {
        console.error(`load ${label}`, e);
        if (Date.now() - lastAlert > 4000) {
          lastAlert = Date.now();
          Alert.alert('Could not load data', e.message || String(e));
        }
        return [];
      }
    },
    add: (item) => store.add(item),
    remove: (id) => store.remove(id),
  };
}

const KEYS = {
  ledgers: 'data:ledgers',
  buyers: 'data:buyers',
  sellers: 'data:sellers',
  invoices: 'data:invoices',
  payments: 'data:payments',
  expenses: 'data:expenses',
  returns: 'data:returns',
  transporters: 'data:transporters',
  lrs: 'data:lrs',
  orders: 'data:orders',
  journals: 'data:journals',
  profile: 'data:profile',
  transfers: 'data:transfers',
};

async function getList(key) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('dataStore read error for', key, e);
    return [];
  }
}

async function setList(key, list) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(list));
    return true;
  } catch (e) {
    console.error('dataStore write error for', key, e);
    return false;
  }
}

async function addItem(key, item) {
  const list = await getList(key);
  const withId = { id: item.id || `${key}-${Date.now()}`, createdAt: new Date().toISOString(), ...item };
  const next = [withId, ...list];
  await setList(key, next);
  return withId;
}

async function removeItem(key, id) {
  const list = await getList(key);
  const next = list.filter((item) => item.id !== id);
  await setList(key, next);
  return next;
}

// One factory used for every entity so behavior stays identical everywhere.
function makeEntity(key) {
  return {
    getAll: () => getList(key),
    add: (item) => addItem(key, item),
    remove: (id) => removeItem(key, id),
    setAll: (list) => setList(key, list),
  };
}

// The signed-up person's own details (one record, not a list)
const profileStore = {
  get: async () => {
    try {
      const raw = await AsyncStorage.getItem(KEYS.profile);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.error('dataStore read error for', KEYS.profile, e);
      return null;
    }
  },
  set: async (profile) => {
    try {
      await AsyncStorage.setItem(KEYS.profile, JSON.stringify(profile));
      return true;
    } catch (e) {
      console.error('dataStore write error for', KEYS.profile, e);
      return false;
    }
  },
};

export const dataStore = {
  ledgers: {
    ...fromDatabase(remote.ledgers, 'ledgers'),
    // Throws on failure: the ledgers screen shows the error itself
    closingBalances: (asOf) => remote.ledgers.closingBalances(asOf),
    update: (id, ledger) => remote.ledgers.update(id, ledger),
    // Throws on failure (e.g. the ledger still has transactions): the edit screen shows the message
    remove: (id) => remote.ledgers.remove(id),
  },
  // statement() throws on failure: the statement screen shows the error itself
  buyers: { ...fromDatabase(remote.buyers, 'buyers'), statement: (id) => remote.buyers.statement(id) },
  sellers: { ...fromDatabase(remote.sellers, 'sellers'), statement: (id) => remote.sellers.statement(id) },
  items: {
    ...fromDatabase(remote.items, 'items'),
    update: (id, item) => remote.items.update(id, item),
  },
  invoices: fromDatabase(remote.invoices, 'invoices'),
  payments: fromDatabase(remote.payments, 'payments'),
  expenses: fromDatabase(remote.expenses, 'expenses'),
  returns: makeEntity(KEYS.returns),
  transporters: fromDatabase(remote.transporters, 'transporters'),
  lrs: fromDatabase(remote.lrs, 'LRs'),
  orders: fromDatabase(remote.orders, 'orders'),
  journals: fromDatabase(remote.journals, 'settlements'),
  profile: profileStore,
  transfers: fromDatabase(remote.transfers, 'transfer returns'),
  // Deletes what is kept on this device (the signed-up profile). Database records are not touched.
  clearAll: async () => {
    try {
      await AsyncStorage.multiRemove(Object.values(KEYS));
      return true;
    } catch (e) {
      console.error('dataStore clear error', e);
      return false;
    }
  },
};

export default dataStore;
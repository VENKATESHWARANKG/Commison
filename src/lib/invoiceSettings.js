// The choices every new invoice starts with, set per invoice type in Settings -> Invoice Settings.
// Create Invoice reads them from here, so this is the one place that lists the options and their defaults.
export const INVOICE_TYPES = [
  { value: 'Sales', label: 'Sales', description: 'Sell goods to a buyer' },
  { value: 'Purchase', label: 'Purchase', description: 'Buy goods from a seller' },
  { value: 'Return', label: 'Return', description: 'Sales return or purchase return' },
  { value: 'Transfer Goods', label: 'Transfer Goods', description: 'Goods go directly from seller to buyer' },
];

const BASE = {
  enabled: true, // false = this type is not offered in Create Invoice
  withInvoice: true, // false = unbilled entries (no invoice issued)
  withItems: true, // false = one lump-sum amount per invoice
  taxKind: 'tax', // 'tax' | 'nontax'
  supplyType: 'intra', // 'intra' (CGST+SGST) | 'inter' (IGST)
  gstRate: '18', // rate a new item starts with
  paymentType: 'Credit', // 'Credit' | 'Cash' (not used by Transfer Goods)
};

export const DEFAULT_INVOICE_SETTINGS = {
  Sales: BASE,
  Purchase: BASE,
  Return: {
    ...BASE,
    returnKind: 'normal', // 'normal' | 'transfer'
    returnType: 'Sales Return', // 'Sales Return' | 'Purchase Return'
    applyAgainst: 'single', // Transfer Goods Return: 'single' | 'multiple'
  },
  'Transfer Goods': BASE,
};

// Saved settings on top of the defaults, so an option added later still has a value
export const withDefaults = (saved, defaults) =>
  Object.fromEntries(Object.entries(defaults).map(([type, base]) => [type, { ...base, ...(saved && saved[type]) }]));

// The types a form offers (all of them if none is on, so the screen always works)
export function enabledTypes(settings, types) {
  const on = types.filter((t) => settings[t.value].enabled);
  return on.length ? on : types;
}

// Transfer Goods and Transfer Order have both a buyer and a seller, and no payment type
export const isTransferType = (type) => type.startsWith('Transfer');

// One line that says which options an invoice or order uses
export function describeOptions(type, o) {
  if (type === 'Return' && o.returnKind === 'transfer') return 'Transfer Goods Return';
  const taxable = o.withInvoice && o.taxKind === 'tax';
  return [
    type === 'Return' ? o.returnType : '',
    o.withInvoice ? 'With Invoice' : 'Without Invoice',
    o.withItems ? 'Item Breakup' : 'No Item Breakup',
    o.withInvoice ? (taxable ? 'Tax Invoice' : 'Non-Taxable') : '',
    taxable ? (o.supplyType === 'intra' ? 'Within State' : 'Other State') : '',
    isTransferType(type) ? '' : o.paymentType,
  ].filter(Boolean).join(' · ');
}

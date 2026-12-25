// The choices every new order starts with, set per order type in Settings -> Order Settings.
// Same options as Invoice Settings; orders start without GST, as they always have.
export const ORDER_TYPES = [
  { value: 'Sales Order', label: 'Sales Order' },
  { value: 'Purchase Order', label: 'Purchase Order' },
  { value: 'Transfer Order', label: 'Transfer Order' }, // goods go directly from the seller to the buyer
];

const BASE = {
  enabled: true,
  withInvoice: true,
  withItems: true,
  taxKind: 'nontax',
  supplyType: 'intra',
  gstRate: '18',
  paymentType: 'Credit', // not used by Transfer Order
};

export const DEFAULT_ORDER_SETTINGS = Object.fromEntries(ORDER_TYPES.map((t) => [t.value, BASE]));

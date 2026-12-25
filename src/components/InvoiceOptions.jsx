import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../app/utils/theme';
import { isTransferType } from '../lib/invoiceSettings';
import { GST_RATES } from './ItemsEditor';
import RadioGroup from './RadioGroup';

const RETURN_KINDS = [
  { value: 'normal', label: 'Normal Return' },
  { value: 'transfer', label: 'Transfer Goods Return' },
];
const RETURN_TYPES = ['Sales Return', 'Purchase Return'];
const APPLY_AGAINST = [
  { value: 'single', label: 'Single Invoice' },
  { value: 'multiple', label: 'Multiple Invoices' },
];
const INVOICE_MODES = [
  { value: true, label: 'With Invoice' },
  { value: false, label: 'Without Invoice' },
];
const ITEM_MODES = [
  { value: true, label: 'With Item Breakup' },
  { value: false, label: 'Without Item Breakup' },
];
const TAX_KINDS = [
  { value: 'tax', label: 'Tax Invoice' },
  { value: 'nontax', label: 'Non-Taxable' },
];
const SUPPLY_TYPES = [
  { value: 'intra', label: 'Within State' },
  { value: 'inter', label: 'Other State' },
];
const PAYMENT_TYPES = ['Credit', 'Cash'];

function paymentHint(type, o) {
  if (type.endsWith('Order')) return 'How this order will be paid. No payment is recorded until there is an invoice.';
  if (o.paymentType === 'Cash') return 'Settled immediately — nothing stays outstanding.';
  if (type === 'Return') return "Adjusts the party's outstanding balance (credit note).";
  return type === 'Sales'
    ? 'The buyer owes this amount until you record a payment.'
    : 'You owe the seller this amount until you record a payment.';
}

function Option({ label, hint, ...radio }) {
  return (
    <View style={styles.option}>
      <Text style={styles.label}>{label}</Text>
      <RadioGroup {...radio} />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

// Every choice for one invoice or order type. Used by Invoice / Order Settings (the defaults) and by the forms
// (`oneInvoice`: a change for that invoice or order only; the GST rate and Apply Against are then picked in the form itself).
export default function InvoiceOptions({ type, value: o, onChange, oneInvoice = false }) {
  const set = (field) => (v) => onChange({ [field]: v });
  const isReturn = type === 'Return';
  const isTransferReturn = isReturn && o.returnKind === 'transfer';
  const isTaxable = o.withInvoice && o.taxKind === 'tax';

  return (
    <View>
      {isReturn ? (
        <Option
          label="Return Kind"
          value={o.returnKind}
          options={RETURN_KINDS}
          onChange={set('returnKind')}
          hint={isTransferReturn
            ? 'Goods the buyer sent back to the seller, against a Transfer Goods invoice. It reduces what the buyer owes you and what you owe the seller. No new invoice is created.'
            : 'Goods come back against a sales or purchase invoice.'}
        />
      ) : null}
      {isTransferReturn && !oneInvoice ? (
        <Option label="Apply Against" value={o.applyAgainst} options={APPLY_AGAINST} onChange={set('applyAgainst')} />
      ) : null}

      {!isTransferReturn ? (
        <>
          {isReturn ? <Option label="Return Type" value={o.returnType} options={RETURN_TYPES} onChange={set('returnType')} /> : null}
          <Option
            label="Invoice Mode"
            value={o.withInvoice}
            options={INVOICE_MODES}
            onChange={set('withInvoice')}
            hint={type.endsWith('Order')
              ? o.withInvoice ? 'The goods will be billed with an invoice. GST can be applied.' : 'The goods will go without an invoice, so no tax is added.'
              : o.withInvoice
              ? 'A formal numbered document. GST can be applied.'
              : 'Recorded as an unbilled entry — no tax is charged. It still counts toward balances and payments. You can add several at once.'}
          />
          <Option
            label="Item Breakup"
            value={o.withItems}
            options={ITEM_MODES}
            onChange={set('withItems')}
            hint={o.withItems
              ? 'List each item with its quantity and rate.'
              : 'Enter one lump-sum amount instead of an item breakup (e.g. commission, freight, adjustment).'}
          />
          {o.withInvoice ? (
            <Option
              label="Tax Type"
              value={o.taxKind}
              options={TAX_KINDS}
              onChange={set('taxKind')}
              hint={isTaxable ? 'GST is added on the amount.' : 'No tax is charged (bill of supply).'}
            />
          ) : null}
          {isTaxable ? (
            <Option
              label="Place of Supply"
              value={o.supplyType}
              options={SUPPLY_TYPES}
              onChange={set('supplyType')}
              hint={o.supplyType === 'intra' ? 'Tax splits into CGST + SGST (half each).' : 'Tax is charged as IGST (full rate).'}
            />
          ) : null}
          {isTaxable && !oneInvoice ? (
            <Option
              label="Usual GST Rate"
              value={o.gstRate}
              options={GST_RATES.map((rate) => ({ value: rate, label: `${rate}%` }))}
              onChange={set('gstRate')}
              hint="New items start with this rate. You can still change it on each item."
            />
          ) : null}
          {!isTransferType(type) ? (
            <Option label="Payment Type" value={o.paymentType} options={PAYMENT_TYPES} onChange={set('paymentType')} hint={paymentHint(type, o)} />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  option: { marginTop: 16 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.navy, marginBottom: 8 },
  hint: { fontSize: 12, color: COLORS.gray, fontStyle: 'italic', marginTop: 8 },
});

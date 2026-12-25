export const NAME_REGEX = /^[A-Za-z\u00C0-\u024F]+(?:[ ][A-Za-z\u00C0-\u024F]+)*$/;
export const MOBILE_REGEX = /^[0-9]{10}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
 
export function validateName(value) {
  const trimmed = (value || '').trim();
  if (!trimmed) return 'Name is required';
  if (!NAME_REGEX.test(trimmed)) return 'Name should not contain numbers or special characters';
  return '';
}
 
export function validateMobile(value) {
  if (!value) return 'Mobile number is required';
  if (!MOBILE_REGEX.test(value)) return 'Enter 10 digit mobile number';
  return '';
}
 
export function validateEmail(value, required = true) {
  const trimmed = (value || '').trim();
  if (!trimmed) return required ? 'Email address is required' : '';
  if (!EMAIL_REGEX.test(trimmed)) return 'Enter a valid email address';
  return '';
}
 
export function validateRequired(value, label) {
  if (!value || !String(value).trim()) return `${label} is required`;
  return '';
}
 
export function validateAmount(value) {
  if (!value) return 'Amount is required';
  if (!/^\d+(\.\d{1,2})?$/.test(value) || Number(value) <= 0) return 'Enter a valid amount';
  return '';
}

// GSTIN: 2-digit state code + PAN + entity number + Z + check character, e.g. 29ABCDE1234F1Z5
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
// ARN: the application number given while a GST registration is pending, e.g. AA290125000123A
export const ARN_REGEX = /^[A-Z]{2}[0-9]{12}[0-9A-Z]$/;
export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

// A party has one tax number; its format tells which kind it is
export function taxTypeOf(number) {
  if (!number || GSTIN_REGEX.test(number)) return 'GST';
  return ARN_REGEX.test(number) ? 'ARN' : 'TAX';
}

export function validateTaxNumber(type, number) {
  if (!number) return '';
  if (type === 'GST' && !GSTIN_REGEX.test(number)) return 'Enter a valid 15-character GSTIN (e.g. 29ABCDE1234F1Z5)';
  if (type === 'ARN' && !ARN_REGEX.test(number)) return 'Enter a valid 15-character ARN (e.g. AA290125000123A)';
  if (type === 'TAX' && number.length < 5) return 'Enter a valid tax number';
  return '';
}

export const isBlankAccount = (a) => !a.bankName.trim() && !a.accountNumber && !a.ifsc;

// Errors for each bank account, or null when all are fine. Accounts left completely blank are ignored.
export function validateBankAccounts(accounts) {
  const errors = accounts.map((a, i) => {
    if (isBlankAccount(a)) return {};
    const e = {};
    if (!a.bankName.trim()) e.bankName = 'Bank name is required';
    if (!/^[0-9]{9,18}$/.test(a.accountNumber)) e.accountNumber = 'Enter a valid account number (9 to 18 digits)';
    else if (accounts.findIndex((b) => b.accountNumber === a.accountNumber) < i) e.accountNumber = 'This account is already added above';
    if (!IFSC_REGEX.test(a.ifsc)) e.ifsc = 'Enter a valid 11-character IFSC (e.g. HDFC0001234)';
    return e;
  });
  return errors.some((e) => Object.keys(e).length) ? errors : null;
}

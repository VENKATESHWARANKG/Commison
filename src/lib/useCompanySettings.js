import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { saveCompanySettings } from './db/index.js';
import { withDefaults } from './invoiceSettings';

// Settings kept on the company row in the database ('invoice_settings' or 'order_settings').
// change() shows the new choice at once and saves it, one save at a time so the latest choice always wins;
// if a save fails, the screen goes back to what the database last accepted.
export function useCompanySettings(column, defaults) {
  const [value, setValue] = useState(defaults);
  const save = useRef({ queue: Promise.resolve(), saved: defaults });

  const load = (company) => {
    const next = withDefaults(company[column], defaults);
    save.current.saved = next;
    setValue(next);
  };

  const change = (companyId, next) => {
    setValue(next);
    save.current.queue = save.current.queue.then(async () => {
      try {
        await saveCompanySettings(companyId, column, next);
        save.current.saved = next;
      } catch (e) {
        setValue(save.current.saved);
        Alert.alert('Could not save', e.message || String(e));
      }
    });
  };

  return { value, load, change };
}

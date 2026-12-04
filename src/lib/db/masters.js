// Buyers, sellers and ledgers, stored in party / party_address / ledger / account_group.
// Each returns the same record shape the screens used with the on-device store.
import {
  WALKIN_SUPPLIER, check, db, ensureLedger, ensureParty, findLedger, ledgerTypeOf, resetWorkspaceCache,
  selectAll, workspace,
} from './core.js';

async function loadParties(types) {
  const w = await workspace();
  const [parties, addresses] = await Promise.all([
    selectAll('party', '*', (q) => q.eq('company_id', w.companyId).in('party_type', types).order('created_at', { ascending: false })),
    selectAll('party_address', 'party_id,address_line1,address_type,is_default'),
  ]);
  const addressOf = new Map();
  addresses.forEach((a) => { if (!addressOf.has(a.party_id) || a.address_type === 'BILLING') addressOf.set(a.party_id, a.address_line1); });
  return parties
    .filter((p) => p.party_code !== WALKIN_SUPPLIER.code)
    .map((p) => ({
      id: p.party_id,
      code: p.party_code,
      name: p.party_name,
      mobile: p.mobile_number || '',
      email: p.email || '',
      address: addressOf.get(p.party_id) || '',
      gst: p.tax_number || '',
      createdAt: p.created_at,
    }));
}

async function removeParty(id, role) {
  const [party] = await selectAll('party', '*', (q) => q.eq('party_id', id));
  if (!party) return;
  // A party that is both buyer and seller only loses the role being removed
  if (party.party_type === 'BOTH') {
    check(await db().from('party').update({ party_type: role === 'CUSTOMER' ? 'SUPPLIER' : 'CUSTOMER' }).eq('party_id', id), 'update the party');
    return;
  }
  check(await db().from('party').delete().eq('party_id', id), `delete ${party.party_name}`);
  if (party.ledger_id) {
    // The party's own ledger goes too, unless postings still use it
    const { error } = await db().from('ledger').delete().eq('ledger_id', party.ledger_id);
    if (!error) resetWorkspaceCache();
  }
}

const partyStore = (role, types) => ({
  getAll: () => loadParties(types),
  add: async (p) => {
    const row = await ensureParty(p.name, role, { mobile: p.mobile, email: p.email, gst: p.gst, address: p.address });
    return { ...p, id: row.party_id, code: row.party_code };
  },
  remove: (id) => removeParty(id, role),
});

export const buyers = partyStore('CUSTOMER', ['CUSTOMER', 'BOTH']);
export const sellers = partyStore('SUPPLIER', ['SUPPLIER', 'BOTH']);

export const ledgers = {
  getAll: async () => {
    const w = await workspace();
    const groupName = new Map([...w.groups.values()].map((g) => [g.group_id, g.group_name]));
    const rows = await selectAll('ledger', '*', (q) => q.eq('company_id', w.companyId).order('created_at', { ascending: false }));
    return rows.map((l) => ({
      id: l.ledger_id,
      ledgerName: l.ledger_name,
      ledgerGroup: groupName.get(l.group_id) || '',
      openingBalance: String(l.opening_balance ?? 0),
      balanceType: l.opening_dr_cr === 'C' ? 'Credit' : 'Debit',
      notes: l.description || '',
      createdAt: l.created_at,
    }));
  },
  add: async (l) => {
    if (await findLedger(l.ledgerName)) throw new Error(`A ledger named "${l.ledgerName}" already exists.`);
    const row = await ensureLedger(l.ledgerName, l.ledgerGroup, ledgerTypeOf(l.ledgerGroup), {
      opening_balance: Number(l.openingBalance) || 0,
      opening_dr_cr: l.balanceType === 'Credit' ? 'C' : 'D',
      description: l.notes || null,
    });
    return { ...l, id: row.ledger_id };
  },
  remove: async (id) => {
    check(await db().from('ledger').delete().eq('ledger_id', id), 'delete the ledger');
    resetWorkspaceCache();
  },
};

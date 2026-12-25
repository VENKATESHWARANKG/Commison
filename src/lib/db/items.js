// The item list (Menu -> Items): item + product_category (item group) + unit.
import { check, db, ensureItemGroup, ensureUnit, insertItem, loadItemData, requireItemDetails, workspace } from './core.js';

async function getAll() {
  const { rows, groups, units } = await loadItemData();
  const groupName = new Map([...groups.values()].map((g) => [g.product_category_id, g.category_name]));
  const unitCode = new Map([...units.values()].map((u) => [u.unit_id, u.unit_code]));
  return rows
    .filter((i) => i.item_type !== 'SERVICE') // lump-sum descriptions are kept as service items
    .map((i) => ({
      id: i.item_id,
      name: i.item_name,
      group: groupName.get(i.product_category_id) || '',
      colors: i.colors || [],
      unit: unitCode.get(i.unit_id) || '',
      rate: Number(i.retail_rate) || 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Two items may share a name only in different groups
async function refuseDuplicate(item, id) {
  const { rows, groups } = await loadItemData();
  const groupId = groups.get(item.group.trim().toLowerCase())?.product_category_id ?? null;
  const name = item.name.trim().toLowerCase();
  const clash = rows.some((i) => i.item_id !== id && i.item_type !== 'SERVICE'
    && i.item_name.trim().toLowerCase() === name && (i.product_category_id ?? null) === groupId);
  if (clash) throw new Error(`"${item.name}" is already in ${item.group || 'the items without a group'}.`);
}

async function add(item) {
  if (item.colors.length) await requireItemDetails();
  await refuseDuplicate(item);
  await insertItem(item);
  return item;
}

async function update(id, item) {
  if (item.colors.length) await requireItemDetails();
  await refuseDuplicate(item, id);
  const w = await workspace();
  const old = w.items.rows.find((i) => i.item_id === id);
  if (!old) throw new Error('This item no longer exists.');
  check(await db().from('item').update({
    item_name: item.name.trim(),
    product_category_id: (await ensureItemGroup(item.group))?.product_category_id ?? null,
    unit_id: (await ensureUnit(item.unit))?.unit_id ?? w.unitId,
    retail_rate: Number(item.rate) || 0,
    ...('colors' in old ? { colors: item.colors } : {}),
  }).eq('item_id', id), `save ${item.name}`);
  w.items = null; // load again next time
}

async function remove(id) {
  const { error } = await db().from('item').delete().eq('item_id', id);
  if (error?.code === '23503') throw new Error("This item is used in an order, invoice or return, so it can't be deleted.");
  check({ error }, 'delete the item');
  (await workspace()).items = null;
}

export const items = { getAll, add, update, remove };

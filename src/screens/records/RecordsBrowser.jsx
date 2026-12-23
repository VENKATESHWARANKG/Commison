// A browser for every table in the database: pick a table, see its rows, add / edit / delete a row.
// Forms are built from src/data/schemaMeta.js (generated from the SQL migrations by
// scripts/gen-schema-meta.mjs), so new tables appear here without any extra screen code.
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FlatList, ScrollView, TouchableOpacity } from '../../components/motion';
import { COLORS } from '../../app/utils/theme';
import DropdownField from '../../components/DropdownField';
import { SCHEMA } from '../../data/schemaMeta';
import { DbNotConfigured } from '../../components/DbNotConfigured';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

const PAGE_SIZE = 50;
const NUMERIC_TYPES = ['smallint', 'integer', 'bigint', 'bigserial', 'serial', 'numeric'];
const LABEL_HINTS = ['_name', 'name', 'title', '_no', '_code', 'description'];

const pretty = (name) => name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

// The column that best names a row (party_name, invoice_no, ...), used in lists and foreign-key pickers
function labelColumn(table) {
  const cols = SCHEMA.tables[table]?.columns || [];
  for (const hint of LABEL_HINTS) {
    const hit = cols.find((c) => c.name !== SCHEMA.tables[table].pk && c.name.endsWith(hint));
    if (hit) return hit.name;
  }
  return null;
}

const rowLabel = (table, row) => {
  const col = labelColumn(table);
  const pk = SCHEMA.tables[table]?.pk;
  return col && row[col] != null ? `${row[col]}` : `#${row[pk]}`;
};

// Columns the person fills in: not auto-numbered keys and not calculated columns
const editableColumns = (table) =>
  (SCHEMA.tables[table]?.columns || []).filter((c) => c.type !== 'bigserial' && c.type !== 'serial' && !c.generated);

const toText = (v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));

// ------------------------------------------------------------------------------------------------
// Table list, grouped by schema section
// ------------------------------------------------------------------------------------------------
function TableList({ onOpen }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState({});
  const q = query.trim().toLowerCase();

  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <TextInput style={styles.input} placeholder={`Search ${Object.keys(SCHEMA.tables).length} tables`} value={query} onChangeText={setQuery} placeholderTextColor={COLORS.lightGray} />
      {SCHEMA.sections.map((section) => {
        const tables = section.tables.filter((t) => !q || t.includes(q) || pretty(t).toLowerCase().includes(q));
        if (tables.length === 0) return null;
        const expanded = q || open[section.title];
        return (
          <View key={section.title} style={styles.section}>
            <TouchableOpacity style={styles.sectionHead} onPress={() => setOpen((o) => ({ ...o, [section.title]: !o[section.title] }))}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionCount}>{tables.length} {expanded ? '▴' : '▾'}</Text>
            </TouchableOpacity>
            {expanded
              ? tables.map((t) => (
                  <TouchableOpacity key={t} style={styles.tableRow} onPress={() => onOpen(t)}>
                    <Text style={styles.tableName}>{pretty(t)}</Text>
                    <Text style={styles.tableDesc} numberOfLines={2}>{SCHEMA.tables[t].description}</Text>
                  </TouchableOpacity>
                ))
              : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

// ------------------------------------------------------------------------------------------------
// Rows of one table
// ------------------------------------------------------------------------------------------------
function TableRows({ table, onEdit, onAdd, refreshKey }) {
  const meta = SCHEMA.tables[table];
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      let req = supabase.from(table).select('*').limit(PAGE_SIZE);
      if (meta.pk) req = req.order(meta.pk, { ascending: false });
      const { data, error: err } = await req;
      if (!alive) return;
      setRows(data || []);
      setError(err ? err.message : '');
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [table, meta.pk, refreshKey]);

  // A couple of extra columns to make each row recognisable
  const detailCols = meta.columns.filter((c) => c.name !== meta.pk && c.name !== labelColumn(table) && !c.name.endsWith('_at')).slice(0, 3);

  return (
    <View style={{ flex: 1 }}>
      <Text style={[styles.hint, styles.pad]}>{meta.description}</Text>
      {loading ? <ActivityIndicator style={{ marginTop: 24 }} color={COLORS.navy} /> : null}
      {error ? <Text style={[styles.error, styles.pad]}>{error}</Text> : null}
      {!loading && !error && rows.length === 0 ? <Text style={[styles.hint, styles.pad]}>No rows yet. Tap Add to create one.</Text> : null}
      <FlatList
        data={rows}
        keyExtractor={(r, i) => String(meta.pk ? r[meta.pk] : i)}
        contentContainerStyle={styles.body}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.tableRow} onPress={() => onEdit(item)}>
            <Text style={styles.tableName}>{rowLabel(table, item)}</Text>
            <Text style={styles.tableDesc} numberOfLines={2}>
              {detailCols.map((c) => `${pretty(c.name)}: ${toText(item[c.name]) || '—'}`).join('  ·  ')}
            </Text>
          </TouchableOpacity>
        )}
      />
      <TouchableOpacity style={[styles.primaryButton, styles.floating]} onPress={onAdd}>
        <Text style={styles.primaryText}>＋ Add {pretty(table)}</Text>
      </TouchableOpacity>
    </View>
  );
}

// ------------------------------------------------------------------------------------------------
// Foreign-key picker: lists rows of the referenced table
// ------------------------------------------------------------------------------------------------
function ForeignKeyField({ fk, value, onChange }) {
  const [options, setOptions] = useState([]);
  useEffect(() => {
    let alive = true;
    (async () => {
      const target = SCHEMA.tables[fk.table];
      const label = labelColumn(fk.table);
      const cols = [fk.column, label].filter(Boolean).join(',');
      const { data } = await supabase.from(fk.table).select(cols).limit(500);
      if (!alive) return;
      setOptions((data || []).map((r) => ({ value: String(r[fk.column]), label: label && r[label] != null ? `${r[label]} (#${r[fk.column]})` : `#${r[fk.column]}` })));
      return target;
    })();
    return () => { alive = false; };
  }, [fk.table, fk.column]);

  return (
    <DropdownField
      value={value}
      options={options}
      allowCustom
      title={pretty(fk.table)}
      placeholder={`Select ${pretty(fk.table).toLowerCase()}`}
      onSelect={(v) => onChange(String(v))}
    />
  );
}

// ------------------------------------------------------------------------------------------------
// Add / edit form for one row
// ------------------------------------------------------------------------------------------------
function RecordForm({ table, row, onDone }) {
  const meta = SCHEMA.tables[table];
  const columns = editableColumns(table);
  const isEdit = !!row;
  const [values, setValues] = useState(() => Object.fromEntries(columns.map((c) => [c.name, isEdit ? toText(row[c.name]) : ''])));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const set = (name, v) => {
    setValues((s) => ({ ...s, [name]: v }));
    setErrors((e) => ({ ...e, [name]: '' }));
  };

  // Turns typed text into the value Postgres expects; returns { ok, value }
  const convert = (col, text) => {
    if (text === '' || text == null) return { ok: true, value: null };
    if (col.type === 'boolean') return { ok: true, value: text === 'true' };
    if (NUMERIC_TYPES.includes(col.type)) {
      const n = Number(text);
      return Number.isFinite(n) ? { ok: true, value: n } : { ok: false, msg: 'Enter a number' };
    }
    if (col.type === 'jsonb' || col.type === 'json') {
      try { return { ok: true, value: JSON.parse(text) }; } catch { return { ok: false, msg: 'Enter valid JSON, e.g. {"key": "value"}' }; }
    }
    return { ok: true, value: text };
  };

  const save = async () => {
    const payload = {};
    const nextErrors = {};
    columns.forEach((col) => {
      const res = convert(col, values[col.name]);
      if (!res.ok) { nextErrors[col.name] = res.msg; return; }
      // Leave empty columns out of a new row so the database default applies
      if (res.value === null && !isEdit && col.hasDefault) return;
      if (res.value === null && !col.nullable && !col.hasDefault) { nextErrors[col.name] = 'Required'; return; }
      payload[col.name] = res.value;
    });
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSaving(true);
    setSaveError('');
    const req = isEdit
      ? supabase.from(table).update(payload).eq(meta.pk, row[meta.pk])
      : supabase.from(table).insert(payload);
    const { error } = await req;
    setSaving(false);
    if (error) return setSaveError(error.message);
    onDone();
  };

  const remove = () => {
    Alert.alert(`Delete ${pretty(table)}`, `Delete ${rowLabel(table, row)}? This can't be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from(table).delete().eq(meta.pk, row[meta.pk]);
          if (error) setSaveError(error.message);
          else onDone();
        },
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      {columns.map((col) => {
        const required = !col.nullable && !col.hasDefault;
        const v = values[col.name];
        let field;
        if (col.enumValues) {
          field = <DropdownField value={v} options={col.enumValues} title={pretty(col.name)} placeholder="Select" onSelect={(x) => set(col.name, x)} />;
        } else if (col.fk) {
          field = <ForeignKeyField fk={col.fk} value={v} onChange={(x) => set(col.name, x)} />;
        } else if (col.type === 'boolean') {
          field = (
            <View style={styles.switchRow}>
              <Text style={styles.hint}>{v === '' ? (col.hasDefault ? `Default (${col.default})` : 'Not set') : v === 'true' ? 'Yes' : 'No'}</Text>
              <Switch value={v === 'true'} onValueChange={(on) => set(col.name, on ? 'true' : 'false')} />
            </View>
          );
        } else {
          const multiline = col.type === 'text' || col.type === 'jsonb';
          field = (
            <TextInput
              style={[styles.input, multiline ? styles.multiline : null, errors[col.name] ? styles.inputError : null]}
              value={v}
              onChangeText={(t) => set(col.name, t)}
              multiline={multiline}
              keyboardType={NUMERIC_TYPES.includes(col.type) ? 'decimal-pad' : 'default'}
              autoCapitalize="none"
              placeholder={col.type === 'date' ? 'YYYY-MM-DD' : col.type === 'timestamptz' ? 'YYYY-MM-DDTHH:MM' : col.type === 'time' ? 'HH:MM' : col.hasDefault ? `Default: ${col.default}` : col.type}
              placeholderTextColor={COLORS.lightGray}
            />
          );
        }
        return (
          <View key={col.name} style={styles.fieldWrap}>
            <Text style={styles.label}>{pretty(col.name)}{required ? ' *' : ''}</Text>
            {field}
            {errors[col.name] ? <Text style={styles.error}>{errors[col.name]}</Text> : null}
          </View>
        );
      })}
      {saveError ? <Text style={styles.error}>{saveError}</Text> : null}
      <TouchableOpacity style={styles.primaryButton} disabled={saving} onPress={save}>
        {saving ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.primaryText}>{isEdit ? 'Save changes' : `Add ${pretty(table)}`}</Text>}
      </TouchableOpacity>
      {isEdit ? (
        <TouchableOpacity style={styles.deleteButton} onPress={remove}>
          <Text style={styles.deleteText}>Delete</Text>
        </TouchableOpacity>
      ) : null}
    </ScrollView>
  );
}

// ------------------------------------------------------------------------------------------------
// Shell: header + internal navigation (list → rows → form)
// ------------------------------------------------------------------------------------------------
export default function RecordsBrowser({ onBack }) {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(isSupabaseConfigured);
  const [view, setView] = useState({ name: 'tables' }); // tables | rows {table} | form {table,row}
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setChecking(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const back = useCallback(() => {
    if (view.name === 'form') setView({ name: 'rows', table: view.table });
    else if (view.name === 'rows') setView({ name: 'tables' });
    else onBack && onBack();
  }, [view, onBack]);

  const title = useMemo(() => {
    if (view.name === 'tables') return 'All Records';
    if (view.name === 'rows') return pretty(view.table);
    return view.row ? `Edit ${pretty(view.table)}` : `New ${pretty(view.table)}`;
  }, [view]);

  let content;
  if (!isSupabaseConfigured) {
    content = <View style={styles.pad}><DbNotConfigured /></View>;
  } else if (checking) {
    content = <ActivityIndicator style={{ marginTop: 32 }} color={COLORS.navy} />;
  } else if (!session) {
    // Normally unreachable: the app sends people back to the email + password login as soon as the session ends
    content = <View style={styles.pad}><Text style={styles.signedOut}>Signed out. Log in again with your mobile number.</Text></View>;
  } else if (view.name === 'tables') {
    content = <TableList onOpen={(table) => setView({ name: 'rows', table })} />;
  } else if (view.name === 'rows') {
    content = (
      <TableRows
        table={view.table}
        refreshKey={refreshKey}
        onAdd={() => setView({ name: 'form', table: view.table, row: null })}
        onEdit={(row) => setView({ name: 'form', table: view.table, row })}
      />
    );
  } else {
    content = (
      <RecordForm
        key={`${view.table}-${view.row ? view.row[SCHEMA.tables[view.table].pk] : 'new'}`}
        table={view.table}
        row={view.row}
        onDone={() => { setRefreshKey((k) => k + 1); setView({ name: 'rows', table: view.table }); }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
      <View style={styles.header}>
        <TouchableOpacity onPress={back} style={styles.backButton}>
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
        {session && view.name === 'tables' ? (
          <TouchableOpacity onPress={() => supabase.auth.signOut()} style={styles.backButton}>
            <Text style={styles.signOut}>Sign out</Text>
          </TouchableOpacity>
        ) : <View style={styles.backButton} />}
      </View>
      {content}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.white },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  backButton: { minWidth: 56, height: 36, justifyContent: 'center' },
  backArrow: { fontSize: 22, color: COLORS.navy },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: COLORS.navy, textAlign: 'center' },
  signOut: { fontSize: 12, fontWeight: '600', color: COLORS.blue, textAlign: 'right' },
  body: { padding: 16, paddingBottom: 96 },
  pad: { paddingHorizontal: 16, paddingTop: 12 },
  signedOut: { fontSize: 14, color: COLORS.gray, textAlign: 'center', marginTop: 24 },
  card: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 16 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy, marginBottom: 6 },
  hint: { fontSize: 12, color: COLORS.gray, lineHeight: 18 },
  error: { fontSize: 12, color: COLORS.red, marginTop: 6 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: COLORS.navy, marginTop: 10 },
  inputError: { borderColor: COLORS.red },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  primaryButton: { backgroundColor: COLORS.navy, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 20 },
  primaryText: { color: COLORS.white, fontSize: 15, fontWeight: '600' },
  linkButton: { alignItems: 'center', paddingVertical: 12 },
  linkText: { color: COLORS.blue, fontWeight: '600' },
  floating: { position: 'absolute', left: 16, right: 16, bottom: 16, marginTop: 0 },
  section: { marginTop: 14, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, overflow: 'hidden' },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', padding: 14, backgroundColor: COLORS.bg },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: COLORS.navy, flex: 1 },
  sectionCount: { fontSize: 12, color: COLORS.gray },
  tableRow: { paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: 1, borderTopColor: COLORS.border },
  tableName: { fontSize: 14, fontWeight: '600', color: COLORS.navy },
  tableDesc: { fontSize: 12, color: COLORS.gray, marginTop: 3 },
  fieldWrap: { marginBottom: 6 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.navy, marginTop: 12 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  deleteButton: { borderWidth: 1.5, borderColor: COLORS.red, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 12 },
  deleteText: { color: COLORS.red, fontSize: 15, fontWeight: '700' },
});

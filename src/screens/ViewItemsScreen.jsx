import { useEffect, useMemo, useState } from 'react';
import { Alert, SafeAreaView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { FlatList, TouchableOpacity } from '../components/motion';
import { dataStore } from '../app/utils/dataStore';
import { COLORS } from '../app/utils/theme';
import { groupsOf, sameText } from '../lib/itemList';

const NO_GROUP = 'No group';

// Every item under its item group. Tap an item to edit it; long-press to delete it
export default function ViewItemsScreen({ onBack, onAddItem, onEditItem }) {
  const [items, setItems] = useState(null); // null while loading
  const [search, setSearch] = useState('');

  useEffect(() => {
    let isMounted = true;
    dataStore.items.getAll().then((list) => { if (isMounted) setItems(list); });
    return () => { isMounted = false; };
  }, []);

  // Group headings and their items as one flat list
  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const found = (items || []).filter((i) => [i.name, i.group, ...i.colors].join(' ').toLowerCase().includes(term));
    return [...groupsOf(found), ''].flatMap((group) => {
      const inGroup = found.filter((i) => sameText(i.group, group));
      return inGroup.length ? [{ heading: group || NO_GROUP, count: inGroup.length }, ...inGroup] : [];
    });
  }, [items, search]);

  const confirmDelete = (item) => {
    Alert.alert('Delete item?', `"${item.name}" will be deleted permanently. This can't be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await dataStore.items.remove(item.id);
            setItems((prev) => prev.filter((i) => i.id !== item.id));
          } catch (e) {
            Alert.alert('Could not delete', e.message || String(e));
          }
        },
      },
    ]);
  };

  let emptyText = 'No items yet — tap ➕ to add one';
  if (!items) emptyText = 'Loading…';
  else if (search.trim()) emptyText = `No item matches "${search.trim()}"`;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={onBack} style={styles.backButton} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Items</Text>
        <TouchableOpacity onPress={onAddItem} style={styles.backButton} accessibilityLabel="Add item">
          <Text style={styles.addIcon}>➕</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchRow}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search item, group or colour"
          placeholderTextColor={COLORS.lightGray}
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Text style={styles.clearText}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <FlatList
        data={rows}
        keyExtractor={(row) => (row.heading ? `group:${row.heading}` : String(row.id))}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) =>
          item.heading ? (
            <Text style={styles.heading}>{item.heading} ({item.count})</Text>
          ) : (
            <TouchableOpacity style={styles.itemRow} activeOpacity={0.7} onPress={() => onEditItem(item)} onLongPress={() => confirmDelete(item)}>
              <View style={styles.itemInfo}>
                <Text style={styles.itemName}>{item.name}</Text>
                {item.colors.length ? <Text style={styles.itemColors}>{item.colors.join(', ')}</Text> : null}
              </View>
              <Text style={styles.itemRate}>
                {item.rate > 0 ? `₹ ${item.rate.toLocaleString('en-IN')} / ${item.unit}` : item.unit}
              </Text>
            </TouchableOpacity>
          )
        }
        ListEmptyComponent={<Text style={styles.emptyText}>{emptyText}</Text>}
        ListFooterComponent={rows.length ? <Text style={styles.footer}>Tap an item to edit it, long-press to delete it</Text> : null}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.white },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backArrow: { fontSize: 22, color: COLORS.navy },
  addIcon: { fontSize: 16 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  searchIcon: { fontSize: 14, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 15, color: COLORS.navy, paddingVertical: 0 },
  clearText: { fontSize: 14, color: COLORS.lightGray, marginLeft: 8 },
  listContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  heading: { fontSize: 13, fontWeight: '700', color: COLORS.gray, marginTop: 8, marginBottom: 8 },
  itemInfo: { flex: 1, marginRight: 12 },
  itemName: { fontSize: 14, fontWeight: '700', color: COLORS.navy },
  itemColors: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  itemRate: { fontSize: 13, fontWeight: '600', color: COLORS.navy },
  emptyText: { textAlign: 'center', color: COLORS.gray, marginTop: 40, paddingHorizontal: 20 },
  footer: { textAlign: 'center', fontSize: 12, color: COLORS.lightGray, marginTop: 6 },
});

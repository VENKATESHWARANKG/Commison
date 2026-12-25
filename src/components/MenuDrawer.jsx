import { useEffect, useState } from 'react';
import { Modal, SafeAreaView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { COLORS } from '../app/utils/theme';
import { AnimatedPressable, ScrollView, TouchableOpacity } from './motion';

// Everything that used to live under the "More" tab
const SECTIONS = [
  {
    title: 'Parties',
    items: [
      { key: 'viewLedgers', label: 'Ledgers', emoji: '📒' },
    ],
  },
  {
    title: 'Items',
    items: [
      { key: 'viewItems', label: 'Items', emoji: '🏷️' },
    ],
  },
  {
    title: 'Orders',
    items: [
      { key: 'createOrder', label: 'Create Order', emoji: '📝' },
      { key: 'viewOrders', label: 'View Orders', emoji: '📦' },
    ],
  },
  {
    title: 'Accounts',
    items: [
      { key: 'recordExpense', label: 'Record Expense', emoji: '🧾' },
      { key: 'reports', label: 'Reports', emoji: '📊' },
    ],
  },
  {
    title: 'Transport',
    items: [
      { key: 'addTransporter', label: 'Add Transporter', emoji: '🚛' },
      { key: 'viewLRs', label: "View LR's", emoji: '📋' },
    ],
  },
];

const initialOf = (name) => (name || '').trim().charAt(0).toUpperCase() || '👤';

export default function MenuDrawer({ visible, name, subtitle, onClose, onSelect }) {
  const { width } = useWindowDimensions();
  const drawerWidth = Math.min(width * 0.8, 340);
  const open = useSharedValue(0);
  // The window stays up until the drawer has slid away
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
    open.set(withTiming(visible ? 1 : 0, { duration: visible ? 280 : 200, easing: Easing.out(Easing.cubic) }, (finished) => {
      'worklet';
      if (finished && !visible) scheduleOnRN(setMounted, false);
    }));
  }, [open, visible, mounted]);

  const drawerStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (open.get() - 1) * drawerWidth }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: open.get() }));

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        {/* tapping the dimmed area closes the menu */}
        <AnimatedPressable style={[styles.backdrop, backdropStyle]} onPress={onClose} />
        <Animated.View style={[styles.drawer, { width: drawerWidth }, drawerStyle]}>
          <SafeAreaView style={styles.safeArea}>
            <View style={styles.header}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initialOf(name)}</Text>
              </View>
              <View style={styles.headerText}>
                <Text style={styles.name} numberOfLines={1}>{name || 'Commission Agent'}</Text>
                {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeButton} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <Text style={styles.closeText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.body}>
              {SECTIONS.map((section) => (
                <View key={section.title} style={styles.section}>
                  <Text style={styles.sectionTitle}>{section.title}</Text>
                  {section.items.map((item) => (
                    <TouchableOpacity
                      key={item.key}
                      style={styles.row}
                      activeOpacity={0.7}
                      onPress={() => onSelect && onSelect(item.key)}
                    >
                      <View style={styles.iconWrap}>
                        <Text style={styles.iconEmoji}>{item.emoji}</Text>
                      </View>
                      <Text style={styles.rowLabel}>{item.label}</Text>
                      <Text style={styles.chevron}>›</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </ScrollView>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, flexDirection: 'row' },
  drawer: { backgroundColor: COLORS.white },
  safeArea: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.navy,
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 22,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: { fontSize: 20, fontWeight: '700', color: COLORS.navy },
  headerText: { flex: 1 },
  name: { fontSize: 16, fontWeight: '700', color: COLORS.white },
  subtitle: { fontSize: 12, color: '#C6CBEA', marginTop: 2 },
  closeButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 18, color: COLORS.white },
  body: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 24 },
  section: { marginTop: 10 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.lightGray,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 4,
    marginLeft: 6,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 6, borderRadius: 10 },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.purpleBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  iconEmoji: { fontSize: 17 },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: COLORS.navy },
  chevron: { fontSize: 20, color: COLORS.lightGray },
});
import { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { COLORS } from '../app/utils/theme';
import { TouchableOpacity } from './motion';

const TABS = [
  { key: 'home', label: 'Home', emoji: '🏠' },
  { key: 'invoices', label: 'Invoices', emoji: '📄' },
  { key: 'parties', label: 'Parties', emoji: '👥' },
  { key: 'payments', label: 'Payments', emoji: '💳' },
  { key: 'profile', label: 'Profile', emoji: '👤' },
];
const WIDTH = 100 / TABS.length; // percent

// Every tab screen draws its own bar, so the last position is remembered here for the highlight to slide from
let lastIndex = 0;

export default function BottomTabBar({ activeTab, onTabPress }) {
  const index = TABS.findIndex((tab) => tab.key === activeTab);
  const position = useSharedValue(lastIndex);
  const bounce = useSharedValue(1);

  useEffect(() => {
    if (index === lastIndex) return;
    lastIndex = index;
    position.set(withSpring(index, { damping: 16, stiffness: 180 }));
    bounce.set(withSequence(withTiming(1.3, { duration: 130 }), withSpring(1, { damping: 8, stiffness: 200 })));
  }, [index, position, bounce]);

  const highlightStyle = useAnimatedStyle(() => ({ left: `${position.get() * WIDTH}%` }));
  const bounceStyle = useAnimatedStyle(() => ({ transform: [{ scale: bounce.get() }] }));

  return (
    <View style={styles.tabBar}>
      <Animated.View style={[styles.highlight, highlightStyle]}>
        <View style={styles.highlightLine} />
      </Animated.View>
      {TABS.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tabItem}
            activeOpacity={0.7}
            onPress={() => onTabPress && onTabPress(tab.key)}
          >
            <Animated.Text style={[styles.tabEmoji, isActive ? styles.tabEmojiActive : null, isActive ? bounceStyle : null]}>
              {tab.emoji}
            </Animated.Text>
            <Text style={[styles.tabLabel, isActive ? styles.tabLabelActive : null]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 22 : 10,
  },
  highlight: { position: 'absolute', top: -1, width: `${WIDTH}%`, alignItems: 'center' },
  highlightLine: { width: 36, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: COLORS.blue },
  tabItem: {
    flex: 1,
    alignItems: 'center',
  },
  tabEmoji: {
    fontSize: 18,
    marginBottom: 2,
    opacity: 0.5,
  },
  tabEmojiActive: {
    opacity: 1,
  },
  tabLabel: {
    fontSize: 11,
    color: COLORS.lightGray,
  },
  tabLabelActive: {
    color: COLORS.blue,
    fontWeight: '700',
  },
});

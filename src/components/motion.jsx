// Shared motion for the whole app. TouchableOpacity, ScrollView and FlatList here are used exactly like the
// React Native ones; they only add movement. Reanimated skips all of it when the phone asks for reduced motion.
import { Children, isValidElement, useEffect, useState } from 'react';
import {
  Pressable, FlatList as RNFlatList, ScrollView as RNScrollView, StyleSheet, Text, View,
} from 'react-native';
import Animated, {
  Easing, FadeInDown, Keyframe, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming, ZoomIn,
} from 'react-native-reanimated';

const STEP = 45; // ms between one item and the next
const MAX_STEPS = 9; // later items arrive together, so long pages are never slow to appear

export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// A button that dips under the finger and springs back
export function TouchableOpacity({ style, activeOpacity = 0.75, onPressIn, onPressOut, children, ...props }) {
  const pressed = useSharedValue(0);
  const pressStyle = useAnimatedStyle(() => ({
    opacity: 1 - pressed.get() * (1 - activeOpacity),
    transform: [{ scale: 1 - pressed.get() * 0.04 }],
  }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      onPressIn={(e) => {
        pressed.set(withTiming(1, { duration: 80 }));
        if (onPressIn) onPressIn(e);
      }}
      onPressOut={(e) => {
        pressed.set(withSpring(0, { damping: 12, stiffness: 260 }));
        if (onPressOut) onPressOut(e);
      }}
      style={[style, pressStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}

// Fades up into place when it first appears
export function Appear({ delay = 0, style, children }) {
  const [entering] = useState(() => FadeInDown.delay(delay).duration(380));
  return <Animated.View entering={entering} style={style}>{children}</Animated.View>;
}

// Pops in with a little bounce when it first appears
export function PopIn({ delay = 0, style, children }) {
  const [entering] = useState(() => ZoomIn.delay(delay).springify().damping(13).stiffness(170));
  return <Animated.View entering={entering} style={style}>{children}</Animated.View>;
}

// The wrapper takes over the styles that decide how a child sits in the page
function placement(child) {
  const { flex, flexGrow, alignSelf } = StyleSheet.flatten(child.props.style) || {};
  return { flex, flexGrow, alignSelf };
}

// Each block on the page arrives just after the one above it; blocks added later (errors, extra fields) fade in at once
export function ScrollView({ children, horizontal, ...props }) {
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOpened(true), STEP * MAX_STEPS);
    return () => clearTimeout(timer);
  }, []);
  if (horizontal) return <RNScrollView horizontal {...props}>{children}</RNScrollView>;
  return (
    <RNScrollView {...props}>
      {Children.toArray(children).map((child, i) => {
        if (!isValidElement(child) || StyleSheet.flatten(child.props.style)?.position === 'absolute') return child;
        return (
          <Appear key={child.key} delay={opened ? 0 : Math.min(i, MAX_STEPS) * STEP} style={placement(child)}>
            {child}
          </Appear>
        );
      })}
    </RNScrollView>
  );
}

// The first screenful of rows arrives one after another; rows reached by scrolling are simply there
export function FlatList({ renderItem, ...props }) {
  return (
    <RNFlatList
      {...props}
      renderItem={(info) => (info.index <= MAX_STEPS
        ? <Appear delay={info.index * STEP}>{renderItem(info)}</Appear>
        : renderItem(info))}
    />
  );
}

// A number that counts to its value; `format` turns it into text
export function CountUp({ value, format, style }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (reduced) return undefined;
    const from = shown;
    const start = Date.now();
    let frame;
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / 700);
      setShown(t === 1 ? value : Math.round(from + (value - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- starts from whatever is showing when the value changes
  }, [value, reduced]);
  return <Text style={style}>{format(reduced ? value : shown)}</Text>;
}

// A bar that grows to `pct` percent of its track
export function GrowBar({ pct, delay = 0, style }) {
  const width = useSharedValue(0);
  useEffect(() => {
    width.set(withDelay(delay, withTiming(pct, { duration: 800, easing: Easing.out(Easing.cubic) })));
  }, [width, pct, delay]);
  const barStyle = useAnimatedStyle(() => ({ width: `${width.get()}%` }));
  return <Animated.View style={[style, barStyle]} />;
}

const slideFrom = (x) => new Keyframe({
  from: { opacity: 0, transform: [{ translateX: x }] },
  to: { opacity: 1, transform: [{ translateX: 0 }], easing: Easing.out(Easing.cubic) },
}).duration(300);

// Slides a new screen in: from the right when going deeper, from the left when coming back
export function ScreenTransition({ id, depth, still, children }) {
  const [current, setCurrent] = useState({ id, depth, back: false });
  if (current.id !== id) setCurrent({ id, depth, back: depth < current.depth });
  return (
    <View style={styles.screens}>
      <Animated.View key={id} entering={still ? undefined : slideFrom(current.back ? -48 : 48)} style={styles.screen}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screens: { flex: 1, backgroundColor: '#F5F6FA', overflow: 'hidden' },
  screen: { flex: 1 },
});

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInUp, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import {
  HANDS_BOX, HANDS_GOLD, HANDS_NAVY, LOGO_ARROW, LOGO_BOX, LOGO_LETTERS, LOGO_LINES, LOGO_TAGLINE,
} from './biyarArt';
import { useLoop } from './useLoop';

const NAVY = '#00246B';
const GOLD = '#FBAE0B';
const TAGLINE_LIFT = 40; // the tagline was traced lower down, under a line of text that is no longer shown

function Layer({ width, height, box = LOGO_BOX, children }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${box.width} ${box.height}`}>
      {children}
    </Svg>
  );
}

// One letter of "Biyar": drops in and settles, each a little after the one before
function Letter({ d, index, width, height }) {
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.set(withDelay(150 + index * 90, withSpring(1, { damping: 11, stiffness: 140 })));
  }, [shown, index]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.get() * 2),
    transform: [{ translateY: (1 - shown.get()) * -40 }],
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Layer width={width} height={height}>
        <Defs>
          <LinearGradient id={`letter${index}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0B3A94" />
            <Stop offset="1" stopColor={NAVY} />
          </LinearGradient>
        </Defs>
        <Path d={d} fill={`url(#letter${index})`} fillRule="evenodd" />
      </Layer>
    </Animated.View>
  );
}

export function BiyarLogo({ width }) {
  const height = (width * LOGO_BOX.height) / LOGO_BOX.width;
  // The gold arrow is uncovered from left to right, as if it were being drawn
  const drawn = useSharedValue(0);
  useEffect(() => {
    drawn.set(withDelay(750, withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) })));
  }, [drawn]);
  const arrowStyle = useAnimatedStyle(() => ({ width: drawn.get() * width }));

  return (
    <View style={{ width, height }} accessible accessibilityRole="image" accessibilityLabel="Biyar. Connect. Trade. Grow Together.">
      {LOGO_LETTERS.map((d, i) => <Letter key={i} d={d} index={i} width={width} height={height} />)}
      <Animated.View style={[styles.arrow, { height }, arrowStyle]}>
        <Layer width={width} height={height}><Path d={LOGO_ARROW} fill={GOLD} fillRule="evenodd" /></Layer>
      </Animated.View>
      <Animated.View entering={FadeInUp.delay(900).duration(500)} style={StyleSheet.absoluteFill}>
        <Layer width={width} height={height}>
          <G y={-TAGLINE_LIFT}>
            <Path d={LOGO_TAGLINE} fill={NAVY} fillRule="evenodd" />
            <Path d={LOGO_LINES} fill={GOLD} fillRule="evenodd" />
          </G>
        </Layer>
      </Animated.View>
    </View>
  );
}

// Pops in, then keeps shaking gently
export function Handshake({ width }) {
  const height = (width * HANDS_BOX.height) / HANDS_BOX.width;
  const shake = useLoop(900, 1600);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: (shake.get() - 0.5) * 5 }, { rotate: `${(shake.get() - 0.5) * 5}deg` }],
  }));
  return (
    <Animated.View entering={ZoomIn.delay(700).springify().damping(12)}>
      <Animated.View style={style}>
        <Layer width={width} height={height} box={HANDS_BOX}>
          <Path d={HANDS_GOLD} fill={GOLD} fillRule="evenodd" />
          <Path d={HANDS_NAVY} fill="#06307F" fillRule="evenodd" />
        </Layer>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  arrow: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
});

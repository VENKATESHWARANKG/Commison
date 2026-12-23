import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInUp, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import {
  HANDS_BOX, HANDS_FINGERS, HANDS_GOLD, HANDS_LEFT_SLEEVE, HANDS_RIGHT, LOGO_ARROW, LOGO_BOX, LOGO_LETTERS, LOGO_LINES,
  LOGO_TAGLINE,
} from './brandArt';
import { useLoop } from './useLoop';

const NAVY = '#00246B';
const HAND_NAVY = '#06307F';
const GOLD = '#FBAE0B';
// The tagline was traced at a different size and position: this centres it under the name
const TAGLINE_PLACE = 'translate(54 -140) scale(1.4)';

function Layer({ width, height, box = LOGO_BOX, children }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${box.width} ${box.height}`}>
      {children}
    </Svg>
  );
}

// One letter of "BHYAAR": drops in and settles, each a little after the one before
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

export function BrandLogo({ width }) {
  const height = (width * LOGO_BOX.height) / LOGO_BOX.width;
  // The gold arrow is uncovered from left to right, as if it were being drawn
  const drawn = useSharedValue(0);
  useEffect(() => {
    drawn.set(withDelay(750, withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) })));
  }, [drawn]);
  const arrowStyle = useAnimatedStyle(() => ({ width: drawn.get() * width }));

  return (
    <View style={{ width, height }} accessible accessibilityRole="image" accessibilityLabel="BHYAAR. Connect. Trade. Grow Together.">
      {LOGO_LETTERS.map((d, i) => <Letter key={i} d={d} index={i} width={width} height={height} />)}
      <Animated.View style={[styles.arrow, { height }, arrowStyle]}>
        <Layer width={width} height={height}><Path d={LOGO_ARROW} fill={GOLD} fillRule="evenodd" /></Layer>
      </Animated.View>
      <Animated.View entering={FadeInUp.delay(900).duration(500)} style={StyleSheet.absoluteFill}>
        <Layer width={width} height={height}>
          <G transform={TAGLINE_PLACE}>
            <Path d={LOGO_TAGLINE} fill={NAVY} fillRule="evenodd" />
            <Path d={LOGO_LINES} fill={GOLD} fillRule="evenodd" />
          </G>
        </Layer>
      </Animated.View>
    </View>
  );
}

const MEET = 1250; // ms after the screen opens when the two hands meet

// One hand comes in from each side, they grip, shake firmly, then keep shaking gently
export function Handshake({ width }) {
  const height = (width * HANDS_BOX.height) / HANDS_BOX.width;
  const away = useWindowDimensions().width / 2 + width / 2;
  const apart = useSharedValue(1);
  const grip = useSharedValue(0);
  const pump = useSharedValue(0);
  const shake = useLoop(900, MEET + 900);
  useEffect(() => {
    apart.set(withDelay(MEET - 750, withTiming(0, { duration: 750, easing: Easing.out(Easing.cubic) })));
    grip.set(withDelay(MEET - 60, withTiming(1, { duration: 160 })));
    const move = (to) => withTiming(to, { duration: 130, easing: Easing.inOut(Easing.quad) });
    pump.set(withDelay(MEET + 80, withSequence(move(1), move(-1), move(0.8), move(-0.6), move(0))));
  }, [apart, grip, pump]);

  const leftStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -away * apart.get() }] }));
  const rightStyle = useAnimatedStyle(() => ({ transform: [{ translateX: away * apart.get() }] }));
  const fingersStyle = useAnimatedStyle(() => ({ opacity: grip.get() }));
  const shakeStyle = useAnimatedStyle(() => {
    const gentle = shake.get();
    return {
      transform: [
        { translateY: gentle * 4 + pump.get() * 7 },
        { rotate: `${gentle * 3 + pump.get() * 3}deg` },
      ],
    };
  });
  const layer = { width, height, box: HANDS_BOX };
  return (
    <Animated.View style={[{ width, height }, shakeStyle]}>
      <Animated.View style={[StyleSheet.absoluteFill, leftStyle]}>
        <Layer {...layer}>
          <Path d={HANDS_GOLD} fill={GOLD} fillRule="evenodd" />
          <Path d={HANDS_LEFT_SLEEVE} fill={HAND_NAVY} fillRule="evenodd" />
        </Layer>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, rightStyle]}>
        <Layer {...layer}><Path d={HANDS_RIGHT} fill={HAND_NAVY} fillRule="evenodd" /></Layer>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, fingersStyle]}>
        <Layer {...layer}><Path d={HANDS_FINGERS} fill={HAND_NAVY} fillRule="evenodd" /></Layer>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  arrow: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
});

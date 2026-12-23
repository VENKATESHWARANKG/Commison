import * as SplashScreen from 'expo-splash-screen';
import { createContext, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing, interpolate, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { LOGO_LINES, LOGO_TAGLINE, SPLASH_B } from './login/brandArt';

// True once the splash starts to leave, so the first screen can wait before playing its own animation
export const SplashDone = createContext(true);

const TOTAL = 5000; // ms the splash stays up, including the fade (longer only if a slow phone is still drawing)
const LIMIT = 7500; // ms after which the app opens even if the arrow has not finished
const FADE = 450;
const DRAW_DELAY = 400;
const DRAW = 2400;

const BACKGROUND = '#EEF4FF'; // same as the native splash screen in app.json
const GOLD = '#FBAE0B';
const SIZE = 240; // same as imageWidth in app.json, so the B does not move when this takes over
const BOX = 320;
const SCALE = SIZE / BOX;
const LINE = 14;
const GAP = 7; // background-coloured edge that separates the arrow from the B

// The stock-market line: up, dip, up, dip, up
const POINTS = [[20, 256], [88, 178], [122, 212], [184, 128], [216, 160], [282, 66]];
const LINE_PATH = POINTS.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
const X = POINTS.map((p) => p[0]);
const Y = POINTS.map((p) => p[1]);
const AT = [0]; // distance along the line at each point
const TURN_AT = [];
const TURN = [];
for (let i = 1; i < POINTS.length; i++) {
  const dx = X[i] - X[i - 1];
  const dy = Y[i] - Y[i - 1];
  const start = AT[i - 1];
  const end = start + Math.hypot(dx, dy);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  AT.push(end);
  // The head keeps its direction along a straight part and swings round quickly at each corner
  TURN_AT.push(start + 6, end - 6);
  TURN.push(angle, angle);
}
const LENGTH = AT[AT.length - 1];

const TAGLINE = { width: 290, height: 19, viewBox: '0 256 595 39' };

const HEAD = 60; // arrowhead square, with the tip pointing right
const HEAD_PATH = 'M24 10 L56 30 L24 50 Z';

const AnimatedPath = Animated.createAnimatedComponent(Path);

function Arrow({ drawn }) {
  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - drawn.get()) }));
  const headStyle = useAnimatedStyle(() => {
    const at = drawn.get() * LENGTH;
    return {
      opacity: interpolate(at, [4, 24], [0, 1], 'clamp'),
      transform: [
        { translateX: (interpolate(at, AT, X) - HEAD / 2) * SCALE },
        { translateY: (interpolate(at, AT, Y) - HEAD / 2) * SCALE },
        { rotate: `${interpolate(at, TURN_AT, TURN, 'clamp')}deg` },
      ],
    };
  });
  const line = { d: LINE_PATH, fill: 'none', strokeDasharray: [LENGTH, LENGTH], strokeLinejoin: 'round' };
  return (
    <>
      <Svg style={StyleSheet.absoluteFill} width={SIZE} height={SIZE} viewBox={`0 0 ${BOX} ${BOX}`}>
        <AnimatedPath {...line} stroke={BACKGROUND} strokeWidth={LINE + GAP * 2} animatedProps={lineProps} />
        <AnimatedPath {...line} stroke={GOLD} strokeWidth={LINE} animatedProps={lineProps} />
      </Svg>
      <Animated.View style={[styles.head, headStyle]}>
        <Svg width={HEAD * SCALE} height={HEAD * SCALE} viewBox={`0 0 ${HEAD} ${HEAD}`}>
          <Path d={HEAD_PATH} fill={GOLD} stroke={GOLD} strokeWidth={4} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </>
  );
}

// Shows the B, draws a rising zigzag arrow across it, then fades into the app
export function BrandSplash({ children }) {
  const [timeUp, setTimeUp] = useState(false);
  const [arrowDone, setArrowDone] = useState(false);
  const [gone, setGone] = useState(false);
  const leaving = timeUp && arrowDone;
  const drawn = useSharedValue(0);
  const beat = useSharedValue(1);
  const tagline = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    SplashScreen.hide();
    drawn.set(withDelay(DRAW_DELAY, withTiming(1, { duration: DRAW, easing: Easing.inOut(Easing.sin) }, () => {
      'worklet';
      scheduleOnRN(setArrowDone, true);
    })));
    // A small bump when the arrow reaches the top
    beat.set(withDelay(DRAW_DELAY + DRAW, withSequence(withTiming(1.07, { duration: 160 }), withTiming(1, { duration: 260 }))));
    tagline.set(withDelay(DRAW_DELAY + DRAW - 300, withTiming(1, { duration: 500 })));
    const timer = setTimeout(() => setTimeUp(true), TOTAL - FADE);
    // Never hold the app back if the animation cannot run or finish
    const limit = setTimeout(() => setArrowDone(true), LIMIT);
    return () => {
      clearTimeout(timer);
      clearTimeout(limit);
    };
  }, [drawn, beat, tagline]);

  useEffect(() => {
    if (!leaving) return undefined;
    opacity.set(withTiming(0, { duration: FADE }));
    const timer = setTimeout(() => setGone(true), FADE);
    return () => clearTimeout(timer);
  }, [leaving, opacity]);

  const coverStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const taglineStyle = useAnimatedStyle(() => ({
    opacity: tagline.get(),
    transform: [{ translateY: (1 - tagline.get()) * 10 }],
  }));
  const stageStyle = useAnimatedStyle(() => ({ transform: [{ scale: beat.get() }] }));

  return (
    <SplashDone.Provider value={leaving}>
      {children}
      {!gone && (
        <Animated.View style={[styles.cover, coverStyle]} accessible accessibilityRole="image" accessibilityLabel="BHYAAR. Connect. Trade. Grow Together.">
          <Animated.View style={[styles.stage, stageStyle]}>
            <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${BOX} ${BOX}`}>
              <Defs>
                <LinearGradient id="splashB" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#0B3A94" />
                  <Stop offset="1" stopColor="#00246B" />
                </LinearGradient>
              </Defs>
              <Path d={SPLASH_B} fill="url(#splashB)" fillRule="evenodd" />
            </Svg>
            <Arrow drawn={drawn} />
            {/* Placed below the stage, so the B stays exactly where the native splash shows it */}
            <Animated.View style={[styles.tagline, taglineStyle]}>
              <Svg {...TAGLINE}>
                <Path d={LOGO_TAGLINE} fill="#00246B" fillRule="evenodd" />
                <Path d={LOGO_LINES} fill={GOLD} fillRule="evenodd" />
              </Svg>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      )}
    </SplashDone.Provider>
  );
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFill,
    zIndex: 1000,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BACKGROUND,
  },
  stage: { width: SIZE, height: SIZE },
  tagline: { position: 'absolute', top: SIZE + 4, left: (SIZE - TAGLINE.width) / 2 },
  head: { position: 'absolute', left: 0, top: 0, width: HEAD * SCALE, height: HEAD * SCALE },
});

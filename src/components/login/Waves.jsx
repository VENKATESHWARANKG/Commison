import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useLoop } from './useLoop';

// Shapes are drawn in the design's own coordinates (852 x 1846) and stretched to the screen.
// Every wave hangs over the screen edge by BLEED, so drifting never uncovers the edge.
const BLEED = 24;

// One moving layer. Only transforms change, so the artwork is not redrawn on every frame.
function Drift({ style, viewBox, x = 0, y = 0, duration, delay, children }) {
  const t = useLoop(duration, delay);
  const moving = useAnimatedStyle(() => ({
    transform: [{ translateX: (t.get() - 0.5) * 2 * x }, { translateY: (t.get() - 0.5) * 2 * y }],
  }));
  return (
    <Animated.View style={[styles.layer, style, moving]}>
      <Svg width="100%" height="100%" viewBox={viewBox} preserveAspectRatio="none">{children}</Svg>
    </Animated.View>
  );
}

function Gradient({ id, from, to, vertical }) {
  return (
    <Defs>
      <LinearGradient id={id} x1="0" y1="0" x2={vertical ? '0' : '1'} y2={vertical ? '1' : '0'}>
        <Stop offset="0" stopColor={from} />
        <Stop offset="1" stopColor={to} />
      </LinearGradient>
    </Defs>
  );
}

// Soft blue sky behind everything
export function Backdrop() {
  return (
    <View style={[StyleSheet.absoluteFill, styles.layer]}>
      <Svg width="100%" height="100%" viewBox="0 0 852 1846" preserveAspectRatio="none">
        <Gradient id="sky" from="#C3D7FC" to="#EEF4FF" vertical />
        <Path d="M0 0H852V1846H0Z" fill="url(#sky)" />
      </Svg>
      <Drift style={styles.bleed} viewBox="0 0 852 1846" x={12} y={10} duration={7000}>
        <Path d="M-60 400C80 210 330 70 450 -60H900V60C860 330 640 560 420 700C260 800 80 860 -60 900Z" fill="#FFFFFF" fillOpacity={0.55} />
      </Drift>
      <Drift style={styles.bleed} viewBox="0 0 852 1846" x={-10} y={14} duration={9000}>
        <Path d="M900 40C640 90 420 160 420 330C420 470 640 500 900 330Z" fill="#FFFFFF" fillOpacity={0.5} />
      </Drift>
    </View>
  );
}

// The two ribbons that meet at the handshake
export function Ribbons({ height }) {
  const left = { left: -BLEED, right: '50%', top: 0, height };
  const right = { left: '50%', right: -BLEED, top: 0, height };
  const leftBox = '0 530 426 250';
  const rightBox = '426 510 426 250';
  return (
    <View style={[StyleSheet.absoluteFill, styles.layer]}>
      <Drift style={left} viewBox={leftBox} x={5} y={7} duration={4200}>
        <Path d="M0 541C120 540 240 580 312 646C230 610 100 590 0 650Z" fill="#BFD4FB" fillOpacity={0.8} />
      </Drift>
      <Drift style={left} viewBox={leftBox} x={7} y={4} duration={3600} delay={300}>
        <Gradient id="leftBlue" from="#0A3FA8" to="#3B78E6" />
        <Path d="M0 624C60 590 120 588 180 598C240 610 285 632 316 654C250 636 130 630 0 700Z" fill="url(#leftBlue)" />
        <Gradient id="leftNavy" from="#00205F" to="#1550BE" />
        <Path d="M0 664C70 620 170 605 240 630C262 638 280 644 298 653C235 638 105 646 0 738Z" fill="url(#leftNavy)" />
      </Drift>
      <Drift style={left} viewBox={leftBox} x={6} y={-5} duration={3900}>
        <Gradient id="leftGold" from="#F7A600" to="#FFD070" />
        <Path d="M0 718C70 650 150 628 230 637C290 645 330 670 372 698C320 668 260 652 195 650C110 650 40 710 0 770Z" fill="url(#leftGold)" />
      </Drift>

      <Drift style={right} viewBox={rightBox} x={-5} y={5} duration={4400}>
        <Path d="M540 678C680 700 780 640 852 555V620C770 680 680 705 600 692Z" fill="#DCE8FF" />
      </Drift>
      <Drift style={right} viewBox={rightBox} x={-6} y={-6} duration={3800} delay={200}>
        <Gradient id="rightGold" from="#FFD98A" to="#F9AA05" />
        <Path d="M515 667C600 690 680 670 750 610C795 570 825 545 852 518V565C800 610 740 655 680 675C620 690 560 682 515 667Z" fill="url(#rightGold)" />
      </Drift>
      <Drift style={right} viewBox={rightBox} x={-7} y={5} duration={4000}>
        <Gradient id="rightNavy" from="#6A9BF2" to="#001C58" />
        <Path d="M530 672C640 705 760 660 852 596V700C760 735 640 735 530 672Z" fill="url(#rightNavy)" />
      </Drift>
    </View>
  );
}

export function BottomWave({ height }) {
  const place = { left: -BLEED, right: -BLEED, bottom: -12, height: height + 12 };
  const box = '0 1610 852 236';
  return (
    <View style={[StyleSheet.absoluteFill, styles.layer]}>
      <Drift style={place} viewBox={box} x={8} y={-5} duration={4600}>
        <Gradient id="bottomGold" from="#F9AA05" to="#DCE8FF" />
        <Path d="M0 1772C120 1682 260 1666 430 1698C300 1692 130 1712 0 1830Z" fill="url(#bottomGold)" />
      </Drift>
      <Drift style={place} viewBox={box} x={-8} y={5} duration={5200}>
        <Gradient id="bottomBlue" from="#003087" to="#1763D8" />
        <Path d="M0 1806C130 1690 290 1680 480 1705C640 1730 760 1700 852 1622V1846H0Z" fill="url(#bottomBlue)" />
      </Drift>
      <Drift style={place} viewBox={box} x={6} y={3} duration={4300} delay={250}>
        <Gradient id="bottomNavy" from="#001A54" to="#1558C8" />
        <Path d="M0 1846C130 1740 300 1712 470 1716C640 1728 760 1722 852 1662V1846Z" fill="url(#bottomNavy)" />
        <Path d="M550 1846C680 1790 780 1740 852 1670V1846Z" fill="#6C9DF5" fillOpacity={0.6} />
      </Drift>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', pointerEvents: 'none' },
  bleed: { left: -BLEED, right: -BLEED, top: -BLEED, bottom: -BLEED },
});

// First screen of the app. The email comes first; the password box then opens in the same card.
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput,
  useWindowDimensions, View,
} from 'react-native';
import Animated, {
  FadeInDown, FadeInUp, interpolateColor, LinearTransition, useAnimatedStyle, useSharedValue, withSequence, withSpring,
  withTiming, ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BiyarLogo, Handshake } from '../components/login/BiyarLogo';
import { useLoop } from '../components/login/useLoop';
import { Backdrop, BottomWave, Ribbons } from '../components/login/Waves';

const COLORS = {
  navy: '#00246B',
  white: '#FFFFFF',
  gray: '#5F6B95',
  placeholder: '#6B769C',
  border: '#D3E0FB',
  blue: '#0B4FD6',
  pale: '#CFDFFC',
  error: '#DC2626',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DESIGN_WIDTH = 426;
const DESIGN_HEIGHT = 923;
const grow = LinearTransition.duration(260);

// Shrinks slightly while pressed
function PressScale({ style, children, ...props }) {
  const scale = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={pressed} layout={grow}>
      <Pressable
        accessibilityRole="button"
        style={style}
        onPressIn={() => scale.set(withTiming(0.97, { duration: 90 }))}
        onPressOut={() => scale.set(withSpring(1, { damping: 12, stiffness: 260 }))}
        {...props}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

function Field({ ref, icon, error, right, ...props }) {
  const focus = useSharedValue(0);
  const box = useAnimatedStyle(() => ({
    borderColor: error ? COLORS.error : interpolateColor(focus.get(), [0, 1], [COLORS.border, COLORS.blue]),
  }));
  return (
    <View>
      <Animated.View style={[styles.field, box]}>
        <Svg width={22} height={22} viewBox="0 0 24 24">{icon}</Svg>
        <TextInput
          ref={ref}
          style={styles.input}
          placeholderTextColor={COLORS.placeholder}
          autoCapitalize="none"
          autoCorrect={false}
          onFocus={() => focus.set(withTiming(1, { duration: 180 }))}
          onBlur={() => focus.set(withTiming(0, { duration: 180 }))}
          {...props}
        />
        {right}
      </Animated.View>
      {error ? <Animated.Text entering={FadeInUp.duration(180)} style={styles.error}>{error}</Animated.Text> : null}
    </View>
  );
}

const MAIL_ICON = (
  <>
    <Rect x="2" y="4" width="20" height="16" rx="3" fill={COLORS.navy} />
    <Path d="M5 8l7 5 7-5" stroke={COLORS.white} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </>
);
const LOCK_ICON = (
  <>
    <Path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" stroke={COLORS.navy} strokeWidth="2.4" fill="none" />
    <Rect x="4" y="10" width="16" height="12" rx="3" fill={COLORS.navy} />
    <Circle cx="12" cy="16" r="1.8" fill={COLORS.white} />
  </>
);

// onLogin(email, password): logs in, or throws an error whose message is shown in the card
// notice: a message to show above the form, e.g. after signing up
export default function LoginScreen({ onLogin, onCreateAccountPress, initialEmail = '', notice = '' }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [askPassword, setAskPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef(null);

  // Move the cursor to the password once its box has finished opening (it can't take focus while still hidden)
  useEffect(() => {
    if (!askPassword) return undefined;
    const timer = setTimeout(() => passwordRef.current?.focus(), 320);
    return () => clearTimeout(timer);
  }, [askPassword]);

  // Sizes follow the design, shrinking the top part on short phones and staying phone-sized on wide screens
  const scale = Math.min(width, 460) / DESIGN_WIDTH;
  const short = Math.max(0.68, Math.min(1, (height - insets.top - insets.bottom) / DESIGN_HEIGHT));
  const heroScale = scale * short;

  const nudge = useLoop(700);
  const arrowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: nudge.get() * 4 }] }));
  const glow = useLoop(1500);
  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.55 - glow.get() * 0.4, transform: [{ scale: 1 + glow.get() * 0.16 }] }));
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));

  const fail = (next) => {
    setErrors(next);
    const step = (x) => withTiming(x, { duration: 55 });
    shake.set(withSequence(step(-9), step(9), step(-6), step(6), step(0)));
  };

  const handleLogin = async () => {
    if (busy) return;
    const address = email.trim();
    if (!address) return fail({ email: 'Email address is required' });
    if (!EMAIL_REGEX.test(address)) return fail({ email: 'Enter a valid email address' });
    if (!askPassword) {
      setErrors({});
      setAskPassword(true);
      return;
    }
    if (!password) return fail({ password: 'Password is required' });
    setErrors({});
    setBusy(true);
    try {
      await onLogin(address, password);
    } catch (e) {
      fail({ form: e.message || String(e) });
    }
    setBusy(false);
  };

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      <Backdrop />
      <BottomWave height={Math.min(125 * scale, height * 0.14)} />

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: insets.top + 76 * heroScale * short, paddingBottom: insets.bottom + 100 * heroScale }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <BiyarLogo width={297 * heroScale} />

          <View style={[styles.hands, { height: 122 * heroScale }]}>
            <Ribbons height={122 * heroScale} />
            <Handshake width={137 * heroScale} />
          </View>

          <Animated.View entering={FadeInDown.delay(350).duration(600)} style={[styles.cardWrap, { width: 392 * scale, marginTop: 44 * heroScale }]}>
            <Animated.View style={shakeStyle}>
              <Animated.View layout={grow} style={styles.card}>
                <Text style={styles.title} accessibilityRole="header">Welcome Back!</Text>
                <Text style={styles.subtitle}>{askPassword ? 'Enter your password to log in' : 'Login to continue your journey'}</Text>
                {notice ? <Text style={styles.notice}>{notice}</Text> : null}

                <Field
                  icon={MAIL_ICON}
                  error={errors.email}
                  placeholder="Enter your email address"
                  accessibilityLabel="Email address"
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="username"
                  returnKeyType="next"
                  value={email}
                  onChangeText={(v) => { setEmail(v); setErrors({}); }}
                  onSubmitEditing={() => (askPassword ? passwordRef.current?.focus() : handleLogin())}
                />
                {askPassword ? (
                  <Animated.View entering={FadeInUp.duration(280)} style={styles.password}>
                    <Field
                      ref={passwordRef}
                      icon={LOCK_ICON}
                      error={errors.password}
                      placeholder="Enter your password"
                      accessibilityLabel="Password"
                      secureTextEntry={!showPassword}
                      autoComplete="current-password"
                      textContentType="password"
                      returnKeyType="go"
                      value={password}
                      onChangeText={(v) => { setPassword(v); setErrors({}); }}
                      onSubmitEditing={handleLogin}
                      right={(
                        <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={12} accessibilityRole="button">
                          <Text style={styles.show}>{showPassword ? 'Hide' : 'Show'}</Text>
                        </Pressable>
                      )}
                    />
                  </Animated.View>
                ) : null}
                {errors.form ? <Animated.Text entering={FadeInUp.duration(180)} style={styles.error}>{errors.form}</Animated.Text> : null}

                <PressScale style={styles.login} onPress={handleLogin} disabled={busy} accessibilityLabel="Login">
                  {busy ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.loginText}>Login</Text>}
                  <Animated.View style={[styles.loginArrow, arrowStyle]}>
                    <Svg width={18} height={18} viewBox="0 0 24 24">
                      <Path d="M3 12h17M13 5l7 7-7 7" stroke={COLORS.navy} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    </Svg>
                  </Animated.View>
                </PressScale>

                <Animated.View layout={grow} style={styles.orRow}>
                  <View style={styles.orLine} />
                  <Text style={styles.or}>or</Text>
                  <View style={styles.orLine} />
                </Animated.View>

                <PressScale style={styles.create} onPress={onCreateAccountPress}>
                  <Svg width={20} height={20} viewBox="0 0 24 24">
                    <Path d="M12 3v18M3 12h18" stroke={COLORS.navy} strokeWidth="4" strokeLinecap="round" />
                  </Svg>
                  <Text style={styles.createText}>Create Account</Text>
                </PressScale>

                <Animated.Text layout={grow} style={styles.terms}>
                  By continuing, you agree to our{'\n'}
                  <Text style={styles.termsLink}>Terms & Privacy Policy</Text>
                </Animated.Text>
              </Animated.View>

              <Animated.View entering={ZoomIn.delay(750).springify().damping(12)} style={styles.avatar}>
                <Animated.View style={[styles.avatarGlow, glowStyle]} />
                <View style={styles.avatarCircle}>
                  <Svg width={42} height={46} viewBox="0 0 42 46">
                    <Circle cx="21" cy="12" r="11.5" fill={COLORS.navy} />
                    <Path d="M1 42C1 31 9 26 21 26s20 5 20 16c0 2-1 3-3 3H4c-2 0-3-1-3-3Z" fill={COLORS.navy} />
                  </Svg>
                </View>
              </Animated.View>
            </Animated.View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const AVATAR = 92;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#EEF4FF', overflow: 'hidden' },
  flex: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  hands: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  cardWrap: { maxWidth: '92%' },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 34,
    paddingHorizontal: 17,
    paddingTop: AVATAR / 2 + 18,
    paddingBottom: 18,
    boxShadow: '0 10px 30px rgba(40, 95, 200, 0.28)',
  },
  avatar: { position: 'absolute', top: -AVATAR / 2 + 18, alignSelf: 'center', width: AVATAR, height: AVATAR },
  avatarGlow: { ...StyleSheet.absoluteFillObject, borderRadius: AVATAR / 2, backgroundColor: COLORS.pale },
  avatarCircle: {
    width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, borderWidth: 6, borderColor: COLORS.white,
    backgroundColor: COLORS.pale, alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5, color: COLORS.navy, textAlign: 'center' },
  subtitle: { fontSize: 16, fontWeight: '600', color: COLORS.gray, textAlign: 'center', marginTop: 4, marginBottom: 18 },
  notice: {
    fontSize: 13, lineHeight: 18, color: COLORS.navy, backgroundColor: '#EAF1FF', borderRadius: 12, padding: 10,
    textAlign: 'center', marginBottom: 14,
  },
  field: {
    flexDirection: 'row', alignItems: 'center', height: 54, borderRadius: 24, borderWidth: 2, paddingHorizontal: 18,
    backgroundColor: COLORS.white,
  },
  input: { flex: 1, minWidth: 0, height: '100%', marginLeft: 14, fontSize: 16, color: COLORS.navy, outlineWidth: 0 },
  password: { marginTop: 12 },
  show: { fontSize: 13, fontWeight: '700', color: COLORS.blue, marginLeft: 8 },
  error: { fontSize: 13, color: COLORS.error, marginTop: 6, marginHorizontal: 12 },
  login: {
    height: 54, borderRadius: 24, marginTop: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.navy, backgroundImage: 'linear-gradient(180deg, #0746AE 0%, #001B58 100%)',
    boxShadow: '0 4px 10px rgba(0, 36, 107, 0.25)',
  },
  loginText: { color: COLORS.white, fontSize: 19, fontWeight: '700' },
  loginArrow: {
    position: 'absolute', right: 16, width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.white,
    alignItems: 'center', justifyContent: 'center',
  },
  orRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 9, paddingHorizontal: 15 },
  orLine: { flex: 1, height: 2, backgroundColor: COLORS.border },
  or: { marginHorizontal: 11, fontSize: 14, fontWeight: '700', color: COLORS.navy },
  create: {
    height: 46, borderRadius: 22, borderWidth: 2, borderColor: COLORS.navy, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 14, backgroundColor: COLORS.white,
  },
  createText: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  terms: { fontSize: 13, lineHeight: 19, fontWeight: '500', color: COLORS.gray, textAlign: 'center', marginTop: 14 },
  termsLink: { color: COLORS.blue, fontWeight: '700' },
});

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
} from 'react-native';

const COLORS = {
  navy: '#1B2559',
  white: '#FFFFFF',
  gray: '#6B7280',
  lightGray: '#9CA3AF',
  border: '#E5E7EB',
  blue: '#3B5BDB',
  bg: '#FFFFFF',
  error: '#DC2626',
};

// Letters (incl. accented) and spaces only — no digits or special characters
const NAME_REGEX = /^[A-Za-z\u00C0-\u024F]+(?:[ ][A-Za-z\u00C0-\u024F]+)*$/;
const MOBILE_REGEX = /^[0-9]{10}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6; // Supabase's default minimum

export default function CreateAccountScreen({ navigation = null, onBack, onContinue, onLoginPress }) {
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({ name: '', mobile: '', email: '', password: '', confirmPassword: '', form: '' });
  const [busy, setBusy] = useState(false);

  const handleBack = () => {
    if (onBack) return onBack();
    if (navigation) navigation.goBack();
  };

  const handleNameChange = (text) => {
    setName(text);
    if (errors.name) setErrors((e) => ({ ...e, name: '' }));
  };

  const handleMobileChange = (text) => {
    const digitsOnly = text.replace(/[^0-9]/g, '');
    setMobile(digitsOnly);
    if (errors.mobile) setErrors((e) => ({ ...e, mobile: '' }));
  };

  const handleEmailChange = (text) => {
    setEmail(text);
    if (errors.email) setErrors((e) => ({ ...e, email: '' }));
  };

  const handlePasswordChange = (text) => {
    setPassword(text);
    if (errors.password) setErrors((e) => ({ ...e, password: '' }));
  };

  const handleConfirmChange = (text) => {
    setConfirmPassword(text);
    if (errors.confirmPassword) setErrors((e) => ({ ...e, confirmPassword: '' }));
  };

  const validate = () => {
    const next = { name: '', mobile: '', email: '', password: '', confirmPassword: '', form: '' };

    const trimmedName = name.trim();
    if (!trimmedName) {
      next.name = 'Full name is required';
    } else if (!NAME_REGEX.test(trimmedName)) {
      next.name = 'Name should not contain numbers or special characters';
    }

    if (!mobile) {
      next.mobile = 'Mobile number is required';
    } else if (!MOBILE_REGEX.test(mobile)) {
      next.mobile = 'Enter 10 digit mobile number';
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      next.email = 'Email address is required';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      next.email = 'Enter a valid email address';
    }

    if (!password) {
      next.password = 'Password is required';
    } else if (password.length < MIN_PASSWORD) {
      next.password = `Password must be at least ${MIN_PASSWORD} characters`;
    }

    if (!confirmPassword) {
      next.confirmPassword = 'Re-enter your password';
    } else if (confirmPassword !== password) {
      next.confirmPassword = 'Passwords do not match';
    }

    setErrors(next);
    return !next.name && !next.mobile && !next.email && !next.password && !next.confirmPassword;
  };

  // Continue creates the account, so wait for it and show any error above the button
  const handleContinue = async () => {
    if (busy || !validate() || !onContinue) return;
    setBusy(true);
    try {
      await onContinue({ name: name.trim(), mobile, email: email.trim(), password });
    } catch (e) {
      setErrors((prev) => ({ ...prev, form: e.message || String(e) }));
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = () => {
    if (onLoginPress) return onLoginPress();
    if (navigation) navigation.navigate('Welcome');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          {/* Back button */}
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>

          {/* Heading */}
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>Let's get started with your details.</Text>

          {/* Full Name */}
          <Text style={styles.label}>Full Name</Text>
          <View style={[styles.inputRow, errors.name ? styles.inputRowError : null]}>
            <Text style={styles.iconText}>👤</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your full name"
              placeholderTextColor={COLORS.lightGray}
              value={name}
              onChangeText={handleNameChange}
              autoCapitalize="words"
            />
          </View>
          {errors.name ? <Text style={styles.errorText}>{errors.name}</Text> : null}

          {/* Mobile Number */}
          <Text style={[styles.label, styles.labelSpacing]}>Mobile Number</Text>
          <View style={[styles.inputRow, errors.mobile ? styles.inputRowError : null]}>
            <View style={styles.countryCode}>
              <Text style={styles.countryCodeText}>+91</Text>
              <Text style={styles.chevron}>⌄</Text>
            </View>
            <View style={styles.divider} />
            <TextInput
              style={styles.input}
              placeholder="Enter mobile number"
              placeholderTextColor={COLORS.lightGray}
              keyboardType="number-pad"
              maxLength={10}
              value={mobile}
              onChangeText={handleMobileChange}
            />
          </View>
          {errors.mobile ? <Text style={styles.errorText}>{errors.mobile}</Text> : null}

          {/* Email Address */}
          <Text style={[styles.label, styles.labelSpacing]}>Email Address</Text>
          <View style={[styles.inputRow, errors.email ? styles.inputRowError : null]}>
            <Text style={styles.iconText}>✉️</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter email address"
              placeholderTextColor={COLORS.lightGray}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={handleEmailChange}
            />
          </View>
          {errors.email ? <Text style={styles.errorText}>{errors.email}</Text> : null}

          {/* Password */}
          <Text style={[styles.label, styles.labelSpacing]}>Password</Text>
          <View style={[styles.inputRow, errors.password ? styles.inputRowError : null]}>
            <Text style={styles.iconText}>🔒</Text>
            <TextInput
              style={styles.input}
              placeholder={`At least ${MIN_PASSWORD} characters`}
              placeholderTextColor={COLORS.lightGray}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              value={password}
              onChangeText={handlePasswordChange}
            />
            <TouchableOpacity onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
              <Text style={styles.showText}>{showPassword ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
          </View>
          {errors.password ? <Text style={styles.errorText}>{errors.password}</Text> : null}

          {/* Confirm Password */}
          <Text style={[styles.label, styles.labelSpacing]}>Confirm Password</Text>
          <View style={[styles.inputRow, errors.confirmPassword ? styles.inputRowError : null]}>
            <Text style={styles.iconText}>🔒</Text>
            <TextInput
              style={styles.input}
              placeholder="Re-enter password"
              placeholderTextColor={COLORS.lightGray}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              value={confirmPassword}
              onChangeText={handleConfirmChange}
            />
          </View>
          {errors.confirmPassword ? <Text style={styles.errorText}>{errors.confirmPassword}</Text> : null}
          {errors.form ? <Text style={styles.errorText}>{errors.form}</Text> : null}

          {/* Continue button */}
          <TouchableOpacity
            style={styles.continueButton}
            activeOpacity={0.85}
            onPress={handleContinue}
            disabled={busy}
          >
            {busy ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.continueText}>Continue</Text>}
          </TouchableOpacity>

          {/* Login link */}
          <View style={styles.loginRow}>
            <Text style={styles.loginText}>Already have an account? </Text>
            <TouchableOpacity onPress={handleLogin}>
              <Text style={styles.loginLink}>Login</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  container: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
    flexGrow: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    marginBottom: 12,
  },
  backArrow: {
    fontSize: 22,
    color: COLORS.navy,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.navy,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.gray,
    marginBottom: 28,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.navy,
    marginBottom: 8,
  },
  labelSpacing: {
    marginTop: 4,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
  },
  inputRowError: {
    borderColor: COLORS.error,
  },
  iconText: {
    fontSize: 16,
    marginRight: 10,
  },
  showText: {
    fontSize: 13,
    color: COLORS.blue,
    fontWeight: '600',
    marginLeft: 8,
  },
  countryCode: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countryCodeText: {
    fontSize: 15,
    color: COLORS.navy,
    fontWeight: '600',
  },
  chevron: {
    fontSize: 14,
    color: COLORS.gray,
    marginLeft: 4,
  },
  divider: {
    width: 1,
    height: '60%',
    backgroundColor: COLORS.border,
    marginHorizontal: 12,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.navy,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.error,
    marginTop: 6,
  },
  continueButton: {
    backgroundColor: COLORS.navy,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 28,
  },
  continueText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  loginText: {
    fontSize: 14,
    color: COLORS.gray,
  },
  loginLink: {
    fontSize: 14,
    color: COLORS.blue,
    fontWeight: '600',
  },
});
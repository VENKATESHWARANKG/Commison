import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ScrollView, TouchableOpacity } from '../components/motion';
import DropdownField from '../components/DropdownField';
import { INDIAN_STATES, districtOptions } from '../data/indiaLocations';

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

const BUSINESS_TYPES = ['Commission Agent', 'Trader', 'Distributor', 'Broker', 'Other'];

const NAME_REGEX = /^[A-Za-z\u00C0-\u024F.]+(?:[ ][A-Za-z\u00C0-\u024F.]+)*$/;
const MOBILE_REGEX = /^[0-9]{10}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// GSTIN: 2-digit state code + PAN + entity number + Z + check character, e.g. 29ABCDE1234F1Z5
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

const EMPTY_ERRORS = { businessName: '', state: '', district: '', city: '', contactName: '', mobile: '', email: '', gstin: '', pan: '' };

export default function BusinessDetailsScreen({ navigation = null, onBack, onContinue, initialEmail = '' }) {
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('Commission Agent');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [contactName, setContactName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [errors, setErrors] = useState(EMPTY_ERRORS);

  const districts = useMemo(() => districtOptions(state), [state]);
  const selectState = (v) => {
    if (v === state) return;
    const options = districtOptions(v);
    setState(v);
    // The old district belongs to another state. Places with a single district (e.g. Chandigarh) are filled in.
    setDistrict(options.length === 1 ? options[0].value : '');
    setErrors((e) => ({ ...e, state: '', district: '' }));
  };

  // Updates a field and clears its error
  const field = (setter, key, clean = (v) => v) => (text) => {
    setter(clean(text));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  };
  const upper = (v) => v.toUpperCase().replace(/\s/g, '');

  const handleBack = () => {
    if (onBack) return onBack();
    if (navigation) navigation.goBack();
  };

  const validate = () => {
    const next = { ...EMPTY_ERRORS };
    if (!businessName.trim()) next.businessName = 'Business name is required';
    if (!state) next.state = 'Select a state';
    if (!district) next.district = 'Select a district';
    if (!city.trim()) next.city = 'City or town is required';

    const name = contactName.trim();
    if (!name) next.contactName = 'Contact person is required';
    else if (!NAME_REGEX.test(name)) next.contactName = 'Name should not contain numbers or special characters';
    if (!mobile) next.mobile = 'Mobile number is required';
    else if (!MOBILE_REGEX.test(mobile)) next.mobile = 'Enter 10 digit mobile number';
    if (email.trim() && !EMAIL_REGEX.test(email.trim())) next.email = 'Enter a valid email address';

    // Tax details are optional, but must be in the right format when given
    if (gstin && !GSTIN_REGEX.test(gstin)) next.gstin = 'Enter a valid 15-character GSTIN (e.g. 29ABCDE1234F1Z5)';
    if (pan && !PAN_REGEX.test(pan)) next.pan = 'Enter a valid 10-character PAN (e.g. ABCDE1234F)';
    if (gstin && pan && GSTIN_REGEX.test(gstin) && gstin.slice(2, 12) !== pan) next.pan = 'PAN does not match the GSTIN';

    setErrors(next);
    return Object.values(next).every((v) => !v);
  };

  const handleContinue = () => {
    if (!validate()) return;
    if (onContinue) {
      onContinue({
        businessName: businessName.trim(),
        businessType,
        city: city.trim(),
        district,
        state,
        address: address.trim(),
        contactName: contactName.trim(),
        mobile,
        email: email.trim(),
        gstin,
        // The PAN is part of the GSTIN, so fill it in when only the GSTIN was given
        pan: pan || (gstin ? gstin.slice(2, 12) : ''),
      });
    }
  };

  // One labelled text box with an optional error underneath
  const input = ({ label, icon, value, onChangeText, error, ...props }) => (
    <>
      <Text style={[styles.label, styles.labelSpacing]}>{label}</Text>
      <View style={[styles.inputRow, error ? styles.inputRowError : null]}>
        <Text style={styles.iconText}>{icon}</Text>
        <TextInput
          style={styles.input}
          placeholderTextColor={COLORS.lightGray}
          value={value}
          onChangeText={onChangeText}
          {...props}
        />
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </>
  );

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
          <TouchableOpacity onPress={handleBack} style={styles.backButton} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>

          {/* Heading */}
          <Text style={styles.title}>Tell us about{'\n'}your business</Text>
          <Text style={styles.subtitle}>Help us personalize your experience.</Text>

          {/* Business Name */}
          <Text style={styles.label}>Business Name</Text>
          <View style={[styles.inputRow, errors.businessName ? styles.inputRowError : null]}>
            <Text style={styles.iconText}>💼</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter business name"
              placeholderTextColor={COLORS.lightGray}
              value={businessName}
              onChangeText={field(setBusinessName, 'businessName')}
            />
          </View>
          {errors.businessName ? <Text style={styles.errorText}>{errors.businessName}</Text> : null}

          {/* Business Type */}
          <Text style={[styles.label, styles.labelSpacing]}>Business Type</Text>
          <View style={styles.radioGroup}>
            {BUSINESS_TYPES.map((type) => (
              <TouchableOpacity
                key={type}
                style={styles.radioRow}
                onPress={() => setBusinessType(type)}
                activeOpacity={0.7}
              >
                <View style={styles.radioOuter}>
                  {businessType === type ? <View style={styles.radioInner} /> : null}
                </View>
                <Text style={styles.radioLabel}>{type}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Business Location */}
          <Text style={[styles.label, styles.labelSpacing]}>Business Location</Text>
          <View style={styles.locationRow}>
            <View style={styles.locationField}>
              <DropdownField
                value={state}
                options={INDIAN_STATES}
                title="Select State"
                placeholder="Select state"
                searchPlaceholder="Search state…"
                error={errors.state}
                onSelect={selectState}
              />
              {errors.state ? <Text style={styles.errorText}>{errors.state}</Text> : null}
            </View>
            <View style={styles.locationGap} />
            <View style={styles.locationField}>
              <DropdownField
                value={district}
                options={districts}
                allowCustom
                disabled={!state}
                title={`Select District in ${state}`}
                placeholder="Select district"
                searchPlaceholder="Search district…"
                error={errors.district}
                onSelect={field(setDistrict, 'district')}
              />
              {errors.district ? <Text style={styles.errorText}>{errors.district}</Text> : null}
            </View>
          </View>

          {input({
            label: 'City / Town', icon: '🏙️', value: city, error: errors.city,
            onChangeText: field(setCity, 'city'), placeholder: 'Enter city or town', autoCapitalize: 'words', maxLength: 100,
          })}
          {input({ label: 'Address (optional)', icon: '📍', value: address, onChangeText: setAddress, placeholder: 'Street, area' })}

          {/* Contact Details */}
          <Text style={styles.sectionTitle}>Contact Details</Text>
          {input({
            label: 'Contact Person', icon: '👤', value: contactName, error: errors.contactName,
            onChangeText: field(setContactName, 'contactName'), placeholder: 'Enter full name', autoCapitalize: 'words',
          })}
          <Text style={[styles.label, styles.labelSpacing]}>Mobile Number</Text>
          <View style={[styles.inputRow, errors.mobile ? styles.inputRowError : null]}>
            <Text style={styles.countryCodeText}>+91</Text>
            <View style={styles.divider} />
            <TextInput
              style={styles.input}
              placeholder="Enter mobile number"
              placeholderTextColor={COLORS.lightGray}
              keyboardType="number-pad"
              maxLength={10}
              value={mobile}
              onChangeText={field(setMobile, 'mobile', (v) => v.replace(/[^0-9]/g, ''))}
            />
          </View>
          {errors.mobile ? <Text style={styles.errorText}>{errors.mobile}</Text> : null}
          {input({
            label: 'Business Email', icon: '✉️', value: email, error: errors.email,
            onChangeText: field(setEmail, 'email'), placeholder: 'Enter email address',
            keyboardType: 'email-address', autoCapitalize: 'none',
          })}

          {/* Tax Details */}
          <Text style={styles.sectionTitle}>Tax Details</Text>
          <Text style={styles.sectionHint}>Optional. Add them now or later from your profile.</Text>
          {input({
            label: 'GSTIN', icon: '🧾', value: gstin, error: errors.gstin,
            onChangeText: field(setGstin, 'gstin', upper), placeholder: '29ABCDE1234F1Z5',
            autoCapitalize: 'characters', maxLength: 15,
          })}
          {input({
            label: 'PAN', icon: '🪪', value: pan, error: errors.pan,
            onChangeText: field(setPan, 'pan', upper), placeholder: 'ABCDE1234F',
            autoCapitalize: 'characters', maxLength: 10,
          })}

          {/* Continue button */}
          <TouchableOpacity
            style={styles.continueButton}
            activeOpacity={0.85}
            onPress={handleContinue}
          >
            <Text style={styles.continueText}>Continue</Text>
          </TouchableOpacity>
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
    lineHeight: 30,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.gray,
    marginBottom: 24,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.navy,
    marginBottom: 8,
  },
  labelSpacing: {
    marginTop: 20,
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
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.navy,
    marginTop: 32,
  },
  sectionHint: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 4,
  },
  countryCodeText: {
    fontSize: 15,
    color: COLORS.navy,
    fontWeight: '600',
  },
  divider: {
    width: 1,
    height: '60%',
    backgroundColor: COLORS.border,
    marginHorizontal: 12,
  },
  radioGroup: {
    marginTop: 4,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.blue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.blue,
  },
  radioLabel: {
    fontSize: 15,
    color: COLORS.navy,
  },
  locationRow: {
    flexDirection: 'row',
  },
  locationField: {
    flex: 1,
  },
  locationGap: {
    width: 12,
  },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
  },
  selectPlaceholderText: {
    fontSize: 14,
    color: COLORS.lightGray,
  },
  selectValueText: {
    fontSize: 14,
    color: COLORS.navy,
    fontWeight: '500',
  },
  chevron: {
    fontSize: 14,
    color: COLORS.gray,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    maxHeight: '60%',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.navy,
    marginBottom: 12,
  },
  modalItem: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalItemText: {
    fontSize: 15,
    color: COLORS.navy,
  },
  modalCancel: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 8,
  },
  modalCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray,
  },
});
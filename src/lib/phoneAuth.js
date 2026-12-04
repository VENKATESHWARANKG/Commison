// Mobile number + OTP login through Supabase Auth (Authentication → Sign In / Providers → Phone).
// Supabase sends the SMS through the provider set up there; test numbers listed there get a fixed code and no SMS.
import { isSupabaseConfigured, supabase } from './supabase';

// The app takes 10-digit Indian numbers; Supabase wants the full international form
const toE164 = (mobile) => `+91${mobile}`;

function friendly(error) {
  const msg = error?.message || String(error);
  if (/expired|invalid/i.test(msg) && /token|otp/i.test(msg)) return 'Wrong or expired OTP. Check the code or resend it.';
  if (/provider.*(disabled|not enabled)|unsupported phone provider/i.test(msg)) {
    return 'Phone login is not turned on in Supabase yet (Authentication → Sign In / Providers → Phone).';
  }
  if (/rate limit|too many/i.test(msg)) return 'Too many attempts. Wait a minute and try again.';
  return msg;
}

function requireClient() {
  if (!isSupabaseConfigured) throw new Error('Database not connected. Fill in .env.local and restart the dev server.');
}

// Sends (or resends) the 6-digit code. Signs the number up automatically the first time it is used.
export async function sendPhoneOtp(mobile) {
  requireClient();
  const { error } = await supabase.auth.signInWithOtp({ phone: toE164(mobile) });
  if (error) throw new Error(friendly(error));
}

// Checks the code and signs in. Returns the new session.
export async function verifyPhoneOtp(mobile, code) {
  requireClient();
  const { data, error } = await supabase.auth.verifyOtp({ phone: toE164(mobile), token: code, type: 'sms' });
  if (error) throw new Error(friendly(error));
  return data.session;
}

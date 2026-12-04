// Email + password login through Supabase Auth (Authentication → Sign In / Providers → Email).
// Supabase answers a successful sign-up or login with a JWT access token and a refresh token; the client in
// ./supabase stores them on the device, sends the JWT with every database request and refreshes it before it expires.
// For sign-up to log the person in straight away, turn OFF "Confirm email" in Supabase
// (Authentication → Sign In / Providers → Email). With it on, they must click the emailed link before logging in.
import { isSupabaseConfigured, supabase } from './supabase';

function friendly(error) {
  const msg = error?.message || String(error);
  if (/invalid login credentials/i.test(msg)) return 'Wrong email or password.';
  if (/email not confirmed/i.test(msg)) return 'Confirm your email first: open the link we sent you, then log in.';
  if (/already registered|already been registered|user already exists/i.test(msg)) {
    return 'An account with this email already exists. Log in instead.';
  }
  if (/password should be at least/i.test(msg)) return msg;
  if (/provider.*(disabled|not enabled)|signups not allowed/i.test(msg)) {
    return 'Email sign-up is not turned on in Supabase yet (Authentication → Sign In / Providers → Email).';
  }
  if (/rate limit|too many/i.test(msg)) return 'Too many attempts. Wait a minute and try again.';
  return msg;
}

function requireClient() {
  if (!isSupabaseConfigured) throw new Error('Database not connected. Fill in .env.local and restart the dev server.');
}

// Creates the account. Name and mobile are kept in the user's metadata (inside the JWT as user_metadata).
// Returns the session, or null when Supabase still wants the email confirmed.
export async function signUpWithPassword({ name, mobile, email, password }) {
  requireClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: name, mobile } },
  });
  if (error) throw new Error(friendly(error));
  // With "Confirm email" on, an address that is already registered comes back with no identities instead of an error
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error('An account with this email already exists. Log in instead.');
  }
  return data.session;
}

// Logs in and returns the session (JWT access token + refresh token).
export async function signInWithPassword(email, password) {
  requireClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(friendly(error));
  return data.session;
}

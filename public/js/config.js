/**
 * Raviya AgeClock — Frontend Configuration
 *
 * IMPORTANT SECURITY NOTE:
 * - Only use your Supabase Project URL and PUBLISHABLE (anon) key here.
 * - NEVER put a secret / service_role key in any frontend file.
 *
 * When SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are left as placeholders,
 * Raviya AgeClock automatically runs in Local Preview Mode so you can test
 * the complete UI, live age counter, DAYS/YEARS toggle, and image uploads
 * in your browser before connecting Supabase.
 */

window.AGECLOCK_CONFIG = {
  APP_NAME: 'Raviya AgeClock',
  TAGLINE: 'Your Life. Every Second.',
  SITE_URL: 'https://age.cryptoraviya.com',
  DEFAULT_TIMEZONE: 'Asia/Colombo',

  // Replace these two values with your real Supabase project credentials:
  SUPABASE_URL: 'YOUR_SUPABASE_URL',
  SUPABASE_PUBLISHABLE_KEY: 'YOUR_SUPABASE_PUBLISHABLE_KEY',

  // Private Storage bucket configured via database/storage-policies.sql
  STORAGE_BUCKET: 'ageclock-assets',
  SIGNED_URL_TTL_SECONDS: 3600, // 1 hour temporary signed URL

  // Optional: deployed Supabase Edge Function URL for complete auth user deletion
  // (Leave empty if not deployed yet — Delete Account will still remove profile & assets.)
  DELETE_ACCOUNT_FUNCTION: '',

  // Upload limits (bytes)
  MAX_LOGO_SIZE_BYTES: 2 * 1024 * 1024, // 2 MB
  MAX_BG_SIZE_BYTES: 5 * 1024 * 1024,   // 5 MB
  ALLOWED_IMAGE_TYPES: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],

  // Default visual fallbacks
  DEFAULT_LOGO_URL: 'assets/logo/ageclock-mark.svg',
  DEFAULT_BG_URL: 'assets/images/default-bg.jpg',
};

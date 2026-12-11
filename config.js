// Supabase project details. The anon key is designed to be public; your data is
// protected by the row-level security rules in supabase/schema.sql, NOT by hiding this key.
// Never put the "service_role" key here.
window.HT_CONFIG = {
  SUPABASE_URL: "https://dexavpakvvrhpjamoivo.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRleGF2cGFrdnZyaHBqYW1vaXZvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5ODEzMjAsImV4cCI6MjExMjU1NzMyMH0.zUM5WPoqzk7hFj_8lxgrVf6UotdyfrpZVMv4dTMjFlI",
  // Sign-in protection. Only fill these in if you turned on CAPTCHA in Supabase (Authentication -> Attack Protection).
  // CAPTCHA_PROVIDER is "turnstile" (Cloudflare) or "hcaptcha". The SITE key is public; never put the SECRET key here.
  CAPTCHA_PROVIDER: "turnstile",
  CAPTCHA_SITE_KEY: "0x4AAAAAAGqvuGd4pMUamKqY"
};

-- ============================================================================
-- Gaon Ki Sugandh — Migration 10: Official Brand Story & Prayagraj Store Info
-- Updates singleton store_settings with official contact number, Prayagraj
-- address, and hero copy; clears unverified placeholder hours/email.
-- ============================================================================

update public.store_settings set
  store_name = 'Gaon Ki Sugandh',
  tagline = 'Milawat Ke Khilaf Jang • Jaivik Apnao, Jeevan Bachao',
  contact_number = '+91 9858664422',
  whatsapp_number = '+91 9858664422',
  support_email = null,
  opening_hours = null,
  store_address = '7/7, Lohia Marg, Near Auto Sales Chauraha, Civil Lines, Prayagraj, Uttar Pradesh, India',
  promo_banner_text = 'A War Against Adulteration. A Commitment to Better Food Choices.',
  promo_banner_subtext = 'Discover traditional oils, desi jaggery, grains, pulses and more.',
  promo_banner_discount = 'Milawat Ke Khilaf Jang',
  online_ordering_enabled = true
where id = true;

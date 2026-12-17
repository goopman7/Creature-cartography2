/**
 * ============================================================================
 * CREATURE CARTOGRAPHY v6.3 — CONFIGURATION
 * ============================================================================
 * Connected to your Live Supabase Cloud project & CARTO Basemaps Dark Atlas.
 * Leave SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY blank only if you want
 * Offline / Local Demo Mode.
 */
window.CC_CONFIG = {
  APP_NAME: 'Creature Cartography',
  APP_VERSION: '6.3.0',
  COPYRIGHT_YEAR: '2026',
  SUPABASE_URL: 'https://ldaombfmsflnssbgfhtd.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_tGGUlTDuru71uX5mbcZMrg_LXKi0Hsi',
  CARTO_API_KEY: 'cb1_5qzq_1_46cf20b6ba4c61152c0dc217',
  // Optional: Add a Web Push VAPID public key later when enabling background Edge Function push
  VAPID_PUBLIC_KEY: '',
  ALLOW_GUEST_BROWSING: true,

  // v6.3 Automatic "What's New" Release Notes (bump APP_VERSION & add top entry on every update!)
  RELEASE_NOTES: [
    {
      version: '6.3.0',
      date: '2026-12-16',
      title: 'Launch-Ready Update: Share Links, Safety Controls & What\'s New',
      highlights: [
        '✨ Automatic "What\'s New" popup so you always see new features after an update.',
        '🔗 Share Pin & Share Lore buttons — drop direct links to any sighting or Bestiary entry.',
        '🚫 1-on-1 User Blocking & User Reporting inside DMs and Agent Profiles for safer chats.',
        '🔑 Forgot Password recovery & in-app Delete Account controls inside Settings.',
        '🎯 Precision Local Triangulation (10 / 25 / 50 mi) & 6 Pro Hunting Party Thread Skins.'
      ]
    },
    {
      version: '6.2.0',
      date: '2026-12-16',
      title: 'Precision Triangulation & Pro Party Thread Skins',
      highlights: [
        '🎯 Tighter 10 mi, 25 mi, 50 mi, and 100 mi search intervals anchored to your map view.',
        '🎨 6 custom Pro Hunting Party Thread Skins visible to every member in your squad.',
        '📷 Up to 8 photos per Field Journal log for Field Agent Pro supporters.'
      ]
    }
  ],

  // v6.1 Compressed Cloud Media Storage & Triangulation Monetization
  MEDIA_BUCKET: 'cc-media',
  FREE_DAILY_TRIANGULATIONS: 3,
  // Deploy a Supabase Edge Function to verify Play Billing receipts & grant credits
  BILLING_VERIFY_URL: 'https://ldaombfmsflnssbgfhtd.supabase.co/functions/v1/verify-play-purchase',
  // Optional: Stripe Payment Link for non-Android web users
  WEB_CHECKOUT_URL: '',
  BILLING_PRODUCTS: [
    {
      sku: 'triangulation_pack_10',
      name: '10 Extra Area Scans',
      price: '$1.99',
      credits: 10,
      isPro: false,
      type: 'consumable',
      desc: 'Never expire. Used only after your 3 free daily generations run out.'
    },
    {
      sku: 'triangulation_pack_30',
      name: '30 Extra Area Scans',
      price: '$4.99',
      credits: 30,
      isPro: false,
      type: 'consumable',
      badge: 'Best Value',
      desc: 'Best credit rate for active weekend hunting parties.'
    },
    {
      sku: 'field_agent_pro_monthly',
      name: 'Field Agent Pro',
      price: '$4.99 / mo',
      credits: 0,
      isPro: true,
      type: 'subscription',
      badge: 'Unlimited',
      desc: 'Unlimited area scans, 6 custom Hunting Party thread skins (visible to your squad), 8 photos/log & Pro flair.'
    }
  ]
};

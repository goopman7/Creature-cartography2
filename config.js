/**
 * ============================================================================
 * CREATURE CARTOGRAPHY v6.7 — CONFIGURATION & GOOGLE PLAY BILLING DEFAULTS
 * ============================================================================
 * Connected to your Live Supabase Cloud project & CARTO Basemaps Dark Atlas.
 * Leave SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY blank only if you want
 * Offline / Local Demo Mode.
 *
 * Edit BILLING.PRODUCTS below if you change Product IDs (SKUs) or prices in
 * Google Play Console. When running inside the Play Store Android TWA, live
 * localized prices are fetched directly from Google Play via Digital Goods API.
 */
window.CC_CONFIG = {
  APP_NAME: 'Creature Cartography',
  APP_VERSION: '6.7.1',
  COPYRIGHT_YEAR: '2026',
  SUPABASE_URL: 'https://ldaombfmsflnssbgfhtd.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_tGGUlTDuru71uX5mbcZMrg_LXKi0Hsi',
  CARTO_API_KEY: 'cb1_5qzq_1_46cf20b6ba4c61152c0dc217',
  // Optional: Add a Web Push VAPID public key later when enabling background Edge Function push
  VAPID_PUBLIC_KEY: '',
  ALLOW_GUEST_BROWSING: true,

  BILLING: {
    PLAY_PACKAGE_NAME: 'com.creaturecartography.app',
    // Deploy supabase-verify-play-purchase.ts as a Supabase Edge Function at this URL
    VERIFY_ENDPOINT: 'https://ldaombfmsflnssbgfhtd.supabase.co/functions/v1/verify-play-purchase',
    FREE_DAILY_TRIANGULATIONS: 3,
    PRODUCTS: [
      {
        sku: 'pro_pass_monthly',
        type: 'subs',
        title: 'Pro Field Pass',
        badge: 'Most Popular',
        defaultPrice: '$4.99 / mo',
        credits: 0,
        isPro: true,
        featured: true,
        desc: 'Unlimited triangulations, 24h pulsing pins, and custom hunting party skins.',
        perks: [
          'Unlimited daily triangulations (Free tier includes 3/day)',
          '24-hour Pro Pin Pulse beacon on newly posted sightings',
          'All 6 custom Hunting Party Thread Skins for your squads',
          'Pro Investigator badge on your profile & party threads'
        ]
      },
      {
        sku: 'triangulation_credits_10',
        type: 'inapp',
        title: '10 Triangulation Credits',
        badge: 'Never Expire',
        defaultPrice: '$1.99',
        credits: 10,
        isPro: false,
        featured: false,
        desc: 'One-time pack of 10 extra runs — spent only after your 3 free daily runs.',
        perks: [
          '10 extra triangulation runs anytime',
          'Credits never expire & require no subscription'
        ]
      },
      {
        sku: 'triangulation_credits_30',
        type: 'inapp',
        title: '30 Triangulation Credits',
        badge: 'Best Value',
        defaultPrice: '$4.99',
        credits: 30,
        isPro: false,
        featured: false,
        desc: 'One-time pack of 30 extra runs for heavy weekend expeditions.',
        perks: [
          '30 extra triangulation runs (save 17%)',
          'Credits never expire & require no subscription'
        ]
      }
    ]
  }
};

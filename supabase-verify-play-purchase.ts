/**
 * ============================================================================
 * SUPABASE EDGE FUNCTION: verify-play-purchase (v6.7 — Auto-Renewal Safe)
 * ============================================================================
 * Deploy with Supabase CLI when ready to accept live Google Play purchases:
 *   supabase functions new verify-play-purchase
 *   (paste this file into supabase/functions/verify-play-purchase/index.ts)
 *   supabase secrets set GOOGLE_PLAY_SERVICE_ACCOUNT_JSON='<service-account-json>'
 *   supabase functions deploy verify-play-purchase
 *
 * Google Play requires every purchase to be verified & acknowledged server-side
 * within 3 days (otherwise Google automatically refunds the user).
 * For subscriptions, Google Play keeps the SAME purchaseToken across monthly
 * renewals — this function forwards Play's exact expiryTimeMillis to Supabase
 * so month-2+ renewals automatically extend Pro without hitting duplicate errors.
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const PACKAGE_NAME = 'com.creaturecartography.app';

const SKU_MAP: Record<string, { credits: number; isPro: boolean; proDays: number; type: 'subs' | 'inapp' }> = {
  pro_pass_monthly: { credits: 0, isPro: true, proDays: 32, type: 'subs' },
  triangulation_credits_10: { credits: 10, isPro: false, proDays: 0, type: 'inapp' },
  triangulation_credits_30: { credits: 30, isPro: false, proDays: 0, type: 'inapp' },
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization') || '';
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // 1. Authenticate caller via their Supabase JWT
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const { productId, purchaseToken } = await req.json();
    const skuConfig = SKU_MAP[productId];
    if (!skuConfig || !purchaseToken) {
      return new Response(JSON.stringify({ error: 'Invalid productId or purchaseToken' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // 2. Verify & acknowledge purchase with Google Play Developer API
    const saRaw = Deno.env.get('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON');
    if (!saRaw) {
      return new Response(
        JSON.stringify({ error: 'Play Billing server credentials not configured yet.' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const sa = JSON.parse(saRaw);
    const accessToken = await getGoogleAccessToken(sa);
    const baseApi = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE_NAME}`;
    let exactProExpiresAt: string | null = null;

    if (skuConfig.type === 'subs') {
      const verifyUrl = `${baseApi}/purchases/subscriptions/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`;
      const vRes = await fetch(verifyUrl, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (!vRes.ok) throw new Error('Google Play subscription verification failed');
      const subData = await vRes.json();
      if (subData.paymentState === 0) throw new Error('Subscription payment still pending');

      const expiryMs = Number(subData.expiryTimeMillis || 0);
      if (expiryMs > 0 && expiryMs <= Date.now()) {
        return new Response(JSON.stringify({ ok: false, error: 'Subscription expired' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (expiryMs > Date.now()) {
        // Add 24h grace window so minor renewal timing jitter never cuts off an active subscriber
        exactProExpiresAt = new Date(expiryMs + 24 * 60 * 60 * 1000).toISOString();
      }

      if (subData.acknowledgementState === 0) {
        await fetch(`${verifyUrl}:acknowledge`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
      }
    } else {
      const verifyUrl = `${baseApi}/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`;
      const vRes = await fetch(verifyUrl, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (!vRes.ok) throw new Error('Google Play product verification failed');
      const prodData = await vRes.json();
      if (prodData.purchaseState !== 0) throw new Error('Product purchase not completed');

      // Consume repeatable credit packs so the user can buy them again later
      if (prodData.consumptionState === 0) {
        await fetch(`${verifyUrl}:consume`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
      }
    }

    // 3. Atomically grant credits / sync Pro expiry in Supabase via service_role RPC
    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: grantRes, error: grantErr } = await adminClient.rpc('grant_triangulation_purchase', {
      p_user_id: user.id,
      p_product_id: productId,
      p_purchase_token: purchaseToken,
      p_credits: skuConfig.credits,
      p_is_pro: skuConfig.isPro,
      p_pro_days: skuConfig.proDays,
      p_pro_expires_at: exactProExpiresAt,
    });
    if (grantErr) throw grantErr;

    return new Response(JSON.stringify({ ok: true, result: grantRes, expiresAt: exactProExpiresAt }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String((err as Error).message || err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

// Minimal RS256 JWT exchange for Google OAuth2 Android Publisher scope
async function getGoogleAccessToken(sa: { client_email: string; private_key: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const b64u = (obj: unknown) => btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const header = b64u({ alg: 'RS256', typ: 'JWT' });
  const claim = b64u({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  });
  const unsigned = `${header}.${claim}`;
  const pemBody = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const keyBuf = Uint8Array.from(atob(pemBody), (c) => c.charCodeAt(0));
  const cryptoKey = await crypto.subtle.importKey('pkcs8', keyBuf, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, new TextEncoder().encode(unsigned)));
  const sigB64 = btoa(String.fromCharCode(...sig)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${sigB64}`,
    }),
  });
  const tokenJson = await tokenRes.json();
  if (!tokenJson.access_token) throw new Error('Google OAuth token exchange failed');
  return tokenJson.access_token;
}

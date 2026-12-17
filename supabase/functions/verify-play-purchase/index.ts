// ============================================================================
// CREATURE CARTOGRAPHY v6.3 — SUPABASE EDGE FUNCTION: verify-play-purchase
// ============================================================================
// Verifies Google Play Billing purchase tokens via Android Publisher API v3,
// acknowledges purchases so Google does not auto-refund after 3 days, and
// calls public.grant_triangulation_purchase() using the service_role key.
//
// Required Supabase Secrets (set via `supabase secrets set ...`):
//   SUPABASE_URL                 (auto-provided by Supabase)
//   SUPABASE_ANON_KEY            (auto-provided by Supabase)
//   SUPABASE_SERVICE_ROLE_KEY    (auto-provided by Supabase)
//   GOOGLE_PLAY_PACKAGE_NAME     e.g. com.creaturecartography.atlas
//   GOOGLE_SERVICE_ACCOUNT_JSON  Full JSON string of Google Cloud service account
//                                granted "View financial data" & "Manage orders"
//                                in Google Play Console -> Users & permissions.
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const PRODUCT_CATALOG: Record<string, { credits: number; isPro: boolean; proDays: number; type: 'consumable' | 'subscription' }> = {
  triangulation_pack_10: { credits: 10, isPro: false, proDays: 0, type: 'consumable' },
  triangulation_pack_30: { credits: 30, isPro: false, proDays: 0, type: 'consumable' },
  field_agent_pro_monthly: { credits: 0, isPro: true, proDays: 32, type: 'subscription' },
  field_agent_pro: { credits: 0, isPro: true, proDays: 32, type: 'subscription' }
};

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function importPrivateKey(pem: string): Promise<CryptoKey> {
  const cleaned = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return crypto.subtle.importKey(
    'pkcs8',
    bytes.buffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
}

async function getGoogleAccessToken(serviceAccount: { client_email: string; private_key: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  }));

  const signingInput = `${header}.${claim}`;
  const key = await importPrivateKey(serviceAccount.private_key);
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(signingInput)
  );
  const assertion = `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion
    })
  });
  if (!tokenRes.ok) {
    throw new Error(`Google OAuth failed (${tokenRes.status}): ${await tokenRes.text()}`);
  }
  const tokenJson = await tokenRes.json();
  return tokenJson.access_token;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const authHeader = req.headers.get('Authorization') || '';
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const packageName = Deno.env.get('GOOGLE_PLAY_PACKAGE_NAME') || 'com.creaturecartography.atlas';
    const saRaw = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_JSON');

    if (!saRaw) {
      return new Response(JSON.stringify({ error: 'Server missing GOOGLE_SERVICE_ACCOUNT_JSON secret' }), {
        status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
      });
    }

    // 1. Authenticate caller via Supabase JWT
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } }
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
      });
    }

    // 2. Validate SKU & token
    const { sku, purchaseToken } = await req.json();
    const item = PRODUCT_CATALOG[String(sku || '')];
    if (!item || !purchaseToken || typeof purchaseToken !== 'string') {
      return new Response(JSON.stringify({ error: 'Invalid SKU or purchaseToken' }), {
        status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
      });
    }

    // 3. Verify & Acknowledge with Google Play Android Publisher API v3
    const sa = JSON.parse(saRaw);
    const accessToken = await getGoogleAccessToken(sa);
    const apiBase = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(packageName)}`;

    if (item.type === 'consumable') {
      const verifyUrl = `${apiBase}/purchases/products/${encodeURIComponent(sku)}/tokens/${encodeURIComponent(purchaseToken)}`;
      const verifyRes = await fetch(verifyUrl, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!verifyRes.ok) {
        return new Response(JSON.stringify({ error: 'Google Play verification failed', detail: await verifyRes.text() }), {
          status: 402, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
        });
      }
      const purchase = await verifyRes.json();
      // purchaseState: 0 = Purchased, 1 = Canceled, 2 = Pending
      if (purchase.purchaseState !== 0) {
        return new Response(JSON.stringify({ error: 'Purchase not completed', state: purchase.purchaseState }), {
          status: 402, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
        });
      }
      // Acknowledge if not yet acknowledged (acknowledgementState: 0 = not yet acknowledged)
      if (purchase.acknowledgementState === 0) {
        await fetch(`${verifyUrl}:acknowledge`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
      }
    } else {
      const verifyUrl = `${apiBase}/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`;
      const verifyRes = await fetch(verifyUrl, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!verifyRes.ok) {
        return new Response(JSON.stringify({ error: 'Subscription verification failed', detail: await verifyRes.text() }), {
          status: 402, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
        });
      }
      const sub = await verifyRes.json();
      const validStates = ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD'];
      if (!validStates.includes(sub.subscriptionState)) {
        return new Response(JSON.stringify({ error: 'Subscription is not active', state: sub.subscriptionState }), {
          status: 402, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
        });
      }
      if (sub.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING') {
        const ackUrl = `${apiBase}/purchases/subscriptions/${encodeURIComponent(sku)}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`;
        await fetch(ackUrl, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
      }
    }

    // 4. Grant credits or Pro status atomically in Postgres (idempotent by purchaseToken)
    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: grantData, error: grantErr } = await adminClient.rpc('grant_triangulation_purchase', {
      p_user_id: user.id,
      p_product_id: sku,
      p_purchase_token: purchaseToken,
      p_credits: item.credits,
      p_is_pro: item.isPro,
      p_pro_days: item.proDays
    });

    if (grantErr) {
      return new Response(JSON.stringify({ error: 'Database fulfillment failed', detail: grantErr.message }), {
        status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ ok: true, result: grantData }), {
      status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected server error' }), {
      status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
    });
  }
});

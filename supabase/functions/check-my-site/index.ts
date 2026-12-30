import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const CHECK_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h === '::1' ||
    h === '0.0.0.0' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }

  if (h.includes(':')) {
    return h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80') || h === '::';
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
  }

  return false;
}

function validateTargetUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (isBlockedHostname(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function checkSite(rawUrl: string): Promise<{
  isUp: boolean;
  statusCode: number | null;
  responseMs: number;
  reason: string;
}> {
  const start = Date.now();
  let current = validateTargetUrl(rawUrl);
  if (!current) {
    return { isUp: false, statusCode: null, responseMs: 0, reason: 'Blocked or invalid URL' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const response = await fetch(current.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': 'PersonalToolboxMonitor/1.0' },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          return {
            isUp: false,
            statusCode: response.status,
            responseMs: Date.now() - start,
            reason: `Redirect ${response.status} without location`,
          };
        }
        const nextUrl = validateTargetUrl(new URL(location, current).toString());
        if (!nextUrl) {
          return {
            isUp: false,
            statusCode: response.status,
            responseMs: Date.now() - start,
            reason: 'Blocked redirect target',
          };
        }
        current = nextUrl;
        continue;
      }

      const elapsed = Date.now() - start;
      const isUp = response.status >= 200 && response.status < 400;
      return {
        isUp,
        statusCode: response.status,
        responseMs: elapsed,
        reason: isUp ? '' : `HTTP ${response.status}`,
      };
    }

    return {
      isUp: false,
      statusCode: null,
      responseMs: Date.now() - start,
      reason: 'Too many redirects',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error';
    return {
      isUp: false,
      statusCode: null,
      responseMs: Date.now() - start,
      reason: message.includes('abort') ? 'Timed out after 10s' : message.slice(0, 140),
    };
  } finally {
    clearTimeout(timeout);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const authHeader = req.headers.get('Authorization') ?? '';

  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });

  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();

  if (authError || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  let body: { monitorId?: string } = {};
  try {
    body = (await req.json()) as { monitorId?: string };
  } catch {
    body = {};
  }

  let query = userClient
    .from('monitors')
    .select('id, user_id, name, url, active, last_status, fail_count')
    .eq('user_id', user.id);

  if (body.monitorId) {
    query = query.eq('id', body.monitorId);
  } else {
    query = query.eq('active', true);
  }

  const { data: monitors, error: monError } = await query;
  if (monError) {
    return new Response(JSON.stringify({ error: monError.message }), {
      status: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  const results = await Promise.all(
    (monitors ?? []).map(async (monitor) => {
      const check = await checkSite(monitor.url);
      const checkedAt = new Date().toISOString();

      await adminClient.from('monitor_checks').insert({
        user_id: monitor.user_id,
        monitor_id: monitor.id,
        is_up: check.isUp,
        status_code: check.statusCode,
        response_ms: check.responseMs,
        checked_at: checkedAt,
      });

      if (check.isUp) {
        const wasDown = monitor.last_status === 'down';
        await adminClient
          .from('monitors')
          .update({
            last_status: 'up',
            last_status_code: check.statusCode,
            last_response_ms: check.responseMs,
            last_checked_at: checkedAt,
            fail_count: 0,
          })
          .eq('id', monitor.id)
          .eq('user_id', user.id);

        if (wasDown) {
          await adminClient
            .from('incidents')
            .update({ ended_at: checkedAt })
            .eq('monitor_id', monitor.id)
            .eq('user_id', user.id)
            .is('ended_at', null);
        }
      } else {
        await adminClient
          .from('monitors')
          .update({
            last_status: 'down',
            last_status_code: check.statusCode,
            last_response_ms: check.responseMs,
            last_checked_at: checkedAt,
            fail_count: monitor.fail_count + 1,
          })
          .eq('id', monitor.id)
          .eq('user_id', user.id);
      }

      return {
        id: monitor.id,
        name: monitor.name,
        isUp: check.isUp,
        statusCode: check.statusCode,
        responseMs: check.responseMs,
      };
    })
  );

  return new Response(JSON.stringify({ checked: results.length, results }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
});

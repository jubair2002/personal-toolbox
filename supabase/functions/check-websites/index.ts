import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const CHECK_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;
const FAILURES_TO_ALERT = 2;

type MonitorRow = {
  id: string;
  user_id: string;
  name: string;
  url: string;
  active: boolean;
  last_status: string;
  fail_count: number;
};

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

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

  // IPv6 private / link-local ranges
  if (h.includes(':')) {
    if (h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80') || h === '::') {
      return true;
    }
    return false;
  }

  // IPv4 dotted quad checks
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

async function sendExpoPush(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  title: string,
  body: string
) {
  const { data: tokens } = await supabase
    .from('push_tokens')
    .select('id, token')
    .eq('user_id', userId);

  if (!tokens || tokens.length === 0) return;

  const messages = tokens.map((row) => ({
    to: row.token,
    sound: 'default',
    title,
    body,
    priority: 'high',
    channelId: 'toolbox-alerts',
  }));

  try {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });

    if (!res.ok) return;
    const payload = (await res.json()) as {
      data?: { status?: string; details?: { error?: string } }[];
    };

    const staleIds: string[] = [];
    (payload.data ?? []).forEach((ticket, idx) => {
      if (ticket?.status === 'error' && ticket?.details?.error === 'DeviceNotRegistered') {
        const tokenRow = tokens[idx];
        if (tokenRow) staleIds.push(tokenRow.id);
      }
    });

    if (staleIds.length > 0) {
      await supabase.from('push_tokens').delete().in('id', staleIds);
    }
  } catch {
    // Push delivery failure must not break check persistence.
  }
}

Deno.serve(async (req: Request) => {
  const expectedSecret = Deno.env.get('CRON_SECRET') ?? '';
  const providedSecret = req.headers.get('x-cron-secret') ?? '';

  if (!expectedSecret || !timingSafeEqual(expectedSecret, providedSecret)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceKey) {
    return new Response(JSON.stringify({ error: 'Missing Supabase server env' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  const { data: monitors, error } = await supabase
    .from('monitors')
    .select('id, user_id, name, url, active, last_status, fail_count')
    .eq('active', true);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const list = (monitors ?? []) as MonitorRow[];
  const results = await Promise.all(
    list.map(async (monitor) => {
      const check = await checkSite(monitor.url);
      const checkedAt = new Date().toISOString();

      await supabase.from('monitor_checks').insert({
        user_id: monitor.user_id,
        monitor_id: monitor.id,
        is_up: check.isUp,
        status_code: check.statusCode,
        response_ms: check.responseMs,
        checked_at: checkedAt,
      });

      if (check.isUp) {
        const wasDown = monitor.last_status === 'down';
        await supabase
          .from('monitors')
          .update({
            last_status: 'up',
            last_status_code: check.statusCode,
            last_response_ms: check.responseMs,
            last_checked_at: checkedAt,
            fail_count: 0,
          })
          .eq('id', monitor.id);

        if (wasDown) {
          await supabase
            .from('incidents')
            .update({ ended_at: checkedAt })
            .eq('monitor_id', monitor.id)
            .is('ended_at', null);

          await sendExpoPush(
            supabase,
            monitor.user_id,
            `Recovered: ${monitor.name}`,
            `${monitor.url} is back online (${check.responseMs}ms).`
          );
        }
      } else {
        const nextFails = monitor.fail_count + 1;
        const openIncident = nextFails >= FAILURES_TO_ALERT && monitor.last_status !== 'down';

        await supabase
          .from('monitors')
          .update({
            last_status: openIncident || monitor.last_status === 'down' ? 'down' : monitor.last_status,
            last_status_code: check.statusCode,
            last_response_ms: check.responseMs,
            last_checked_at: checkedAt,
            fail_count: nextFails,
          })
          .eq('id', monitor.id);

        if (openIncident) {
          await supabase.from('incidents').insert({
            user_id: monitor.user_id,
            monitor_id: monitor.id,
            started_at: checkedAt,
            reason: check.reason || 'Site unreachable',
          });

          await sendExpoPush(
            supabase,
            monitor.user_id,
            `Down: ${monitor.name}`,
            `${monitor.url} failed checks (${check.reason || 'Unreachable'}).`
          );
        }
      }

      return { id: monitor.id, isUp: check.isUp, statusCode: check.statusCode };
    })
  );

  return new Response(
    JSON.stringify({ checked: results.length, results }),
    { headers: { 'Content-Type': 'application/json' } }
  );
});

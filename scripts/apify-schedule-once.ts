import 'dotenv/config';

type ScheduleResponse = {
  data: { id: string };
};

function getEnv(name: string, required = true): string | undefined {
  const val = process.env[name];
  if (!val && required) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return val;
}

function parseArgMinutes(defaultMinutes = 5): number {
  const m = process.argv.find((a) => a.startsWith('--minutes='));
  if (!m) return defaultMinutes;
  const n = Number(m.split('=')[1]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : defaultMinutes;
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

function getPartsInTimeZone(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  } as Intl.DateTimeFormatOptions);
  const parts = fmt.formatToParts(date);
  const pick = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    hour: pick('hour'),
    minute: pick('minute'),
  };
}

async function main() {
  // Allow CLI overrides
  const argToken = process.argv.find((a) => a.startsWith('--token='))?.split('=')[1];
  const argActor = process.argv.find((a) => a.startsWith('--actorId='))?.split('=')[1];

  const APIFY_TOKEN = argToken || getEnv('APIFY_TOKEN')!;
  const ACTOR_ID = argActor || getEnv('ACTOR_ID')!; // e.g. username/actor-name
  const NEXTJS_BASE_URL = getEnv('NEXTJS_BASE_URL')!;
  const WEBHOOK_SECRET = getEnv('WEBHOOK_SECRET')!;
  const TIMEZONE = process.env.TIMEZONE || 'Asia/Tokyo';

  const minutesFromNow = parseArgMinutes(5);
  const now = new Date();
  const target = addMinutes(now, minutesFromNow);
  const p = getPartsInTimeZone(target, TIMEZONE);

  // Single-run cron: minute hour day month *
  const cronExpression = `${p.minute} ${p.hour} ${p.day} ${p.month} *`;

  const body = {
    name: `temp-once-${Date.now()}`,
    cronExpression,
    timezone: TIMEZONE,
    isEnabled: true,
    isExclusive: true,
    actions: [
      {
        type: 'RUN_ACTOR',
        actorId: ACTOR_ID,
        input: {
          nextjsBaseUrl: NEXTJS_BASE_URL,
          webhookSecret: WEBHOOK_SECRET,
        },
      },
    ],
  };

  const url = `https://api.apify.com/v2/schedules?token=${encodeURIComponent(APIFY_TOKEN)}`;

  console.log('[Apify] Creating one-time schedule');
  console.log(`[Apify] Cron: ${cronExpression} (${TIMEZONE}) in ~${minutesFromNow} minutes`);

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed to create schedule: ${res.status} ${res.statusText} - ${txt}`);
  }

  const json = (await res.json()) as ScheduleResponse;
  const scheduleId = json?.data?.id;
  if (!scheduleId) {
    throw new Error('Schedule created but no ID returned');
  }

  console.log(`[Apify] Schedule created: ${scheduleId}`);
  console.log('[Apify] It will run once at the computed time. Remember to delete it later if needed.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});



import { runSupabaseCloudAutopilot } from '../../src/lib/automation/supabase-runner';

export const config = {
  // Runs daily at 02:00 UTC (07:30 AM IST) independently of active user sessions
  schedule: '0 2 * * *',
};

export default async function handler(req: Request): Promise<Response> {
  let nextRun = 'unknown';
  try {
    const body = await req.json();
    if (body?.next_run) nextRun = String(body.next_run);
  } catch {
    // Scheduled invocation payload optional in manual tests
  }

  const summary = await runSupabaseCloudAutopilot(false);
  console.log('[PennyWise Cron] Daily automation summary:', { nextRun, ...summary });

  return Response.json({
    ok: true,
    next_run: nextRun,
    ...summary,
  });
}

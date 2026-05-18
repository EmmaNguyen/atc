import { getSessionReport } from '../../../_store';

export const dynamic = 'force-dynamic';

function csvEscape(s: string) {
  if (!/[\n\r,\"]/g.test(s)) return s;
  return JSON.stringify(s);
}

export async function GET(_req: Request, ctx: { params: { id: string } }) {
  if (!ctx.params?.id) {
    return new Response('Session id is required', { status: 400 });
  }
  const sessionId = decodeURIComponent(ctx.params.id);
  const report = getSessionReport(sessionId);
  if (!report) {
    return new Response('Session not found', { status: 404 });
  }
  const { summary, events } = report;

  let out = 'session_id,total_events,blocked_count,deny_count,review_count,max_risk,avg_risk,policy_packs\n';
  out += [
    summary.session_id,
    String(summary.total_events),
    String(summary.blocked_count),
    String(summary.deny_count),
    String(summary.review_count),
    summary.max_risk?.toFixed(3) || '',
    summary.avg_risk?.toFixed(3) || '',
    csvEscape(summary.policy_packs.join('|'))
  ].join(',') + '\n\n';

  out += 'id,timestamp_unix_ms,session_id,agent_id,action,rule_name,risk_score,intent_detected,policy_pack\n';
  for (const e of events) {
    const risk = typeof e.risk_score === 'number' ? e.risk_score.toFixed(3) : '';
    out += [
      String(e.id),
      String(e.timestamp_unix_ms),
      e.session_id,
      e.agent_id,
      e.action,
      csvEscape(e.rule_name || ''),
      risk,
      csvEscape(e.intent_detected || ''),
      csvEscape(e.policy_pack || '')
    ].join(',') + '\n';
  }

  return new Response(out, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="audit_${sessionId}.csv"`
    }
  });
}

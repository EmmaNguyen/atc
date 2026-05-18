import { ingest } from '../_store';
import { normalizeLobsterTrapAuditLog, normalizeLobsterTrapResponse } from '../_lobstertrap';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as any;
  const events = Array.isArray(body?.events) ? body.events : [];
  const responseList = Array.isArray(body?.lobstertrap_responses)
    ? body.lobstertrap_responses
    : body?.lobstertrap_response
      ? [body.lobstertrap_response]
      : body?._lobstertrap
        ? [body]
        : [];
  const auditLogs = Array.isArray(body?.lobstertrap_audit_logs)
    ? body.lobstertrap_audit_logs
    : body?.lobstertrap_audit_log
      ? [body.lobstertrap_audit_log]
      : [];

  if (events.length === 0 && responseList.length === 0 && auditLogs.length === 0) {
    return new Response(
      'Expected events, lobstertrap_response(s), or lobstertrap_audit_log(s)',
      { status: 400 }
    );
  }

  const now = Date.now();
  const normalizedEvents = events.map((e: any) => ({
    timestamp_unix_ms: typeof e.timestamp_unix_ms === 'number' ? e.timestamp_unix_ms : now,
    session_id: String(e.session_id || ''),
    agent_id: String(e.agent_id || ''),
    action: String(e.action || 'LOG').toUpperCase(),
    rule_id: e.rule_id ? String(e.rule_id) : undefined,
    rule_name: e.rule_name ? String(e.rule_name) : undefined,
    risk_score: typeof e.risk_score === 'number' ? e.risk_score : undefined,
    intent_detected: e.intent_detected ? String(e.intent_detected) : undefined,
    entities: e.entities ?? undefined,
    domains: e.domains ?? undefined,
    paths: e.paths ?? undefined,
    prompt_redacted: e.prompt_redacted ? String(e.prompt_redacted) : undefined,
    response_redacted: e.response_redacted ? String(e.response_redacted) : undefined,
    raw_hash: e.raw_hash ? String(e.raw_hash) : undefined,
    policy_pack: e.policy_pack ? String(e.policy_pack) : undefined,
    policy_version: e.policy_version ? String(e.policy_version) : undefined
  }));

  const normalizedLobsterResponses = responseList.flatMap((response: any, index: number) =>
    normalizeLobsterTrapResponse(response, {
      policyPack: body?.policy_pack ? String(body.policy_pack) : undefined,
      policyVersion: body?.policy_version ? String(body.policy_version) : undefined,
      timestamp: now + index * 10
    })
  );

  const normalizedAuditLogs = auditLogs
    .map((log: any, index: number) =>
      normalizeLobsterTrapAuditLog(log, {
        policyPack: body?.policy_pack ? String(body.policy_pack) : undefined,
        policyVersion: body?.policy_version ? String(body.policy_version) : undefined,
        timestamp: now + 100 + index * 10
      })
    )
    .filter(Boolean);

  const normalized = [...normalizedEvents, ...normalizedLobsterResponses, ...normalizedAuditLogs];

  for (const e of normalized) {
    if (!e.session_id || !e.agent_id) {
      return new Response('session_id and agent_id required', { status: 400 });
    }
  }

  ingest(normalized);
  return Response.json({ ingested: normalized.length });
}

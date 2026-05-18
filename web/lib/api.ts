// Local demo default: use Next.js API routes (no Go required).
// If you run an external audit service, set NEXT_PUBLIC_AUDITD_BASE_URL (e.g. http://localhost:8080).
export const AUDITD_BASE_URL = process.env.NEXT_PUBLIC_AUDITD_BASE_URL || '';

export type SessionSummary = {
  session_id: string;
  start_unix_ms: number;
  end_unix_ms: number;
  allow_count: number;
  deny_count: number;
  review_count: number;
  blocked_count: number;
  total_events: number;
  max_risk?: number;
  avg_risk?: number;
  entity_types: string[];
  policy_packs: string[];
  last_action: string;
};

export type AuditEvent = {
  id: number;
  timestamp_unix_ms: number;
  session_id: string;
  agent_id: string;
  action: string;
  rule_id?: string;
  rule_name?: string;
  risk_score?: number;
  intent_detected?: string;
  entities_json?: string;
  domains_json?: string;
  paths_json?: string;
  prompt_redacted?: string;
  response_redacted?: string;
  raw_hash?: string;
  policy_pack?: string;
  policy_version?: string;
};

export type RuleSummary = {
  rule: string;
  denies: number;
  reviews: number;
  total: number;
};

export type OverviewSummary = {
  total_sessions: number;
  total_events: number;
  blocked_events: number;
  human_reviews: number;
  average_block_rate: number;
  max_risk?: number;
};

export type SessionReport = {
  summary: SessionSummary;
  events: AuditEvent[];
  unique_domains: string[];
  unique_paths: string[];
  unique_intents: string[];
  top_rules: RuleSummary[];
  compliance_note: string;
};

export async function listSessions(params?: { from?: number; to?: number }) {
  if (AUDITD_BASE_URL) {
    const u = new URL(AUDITD_BASE_URL + '/v1/sessions');
    if (params?.from) u.searchParams.set('from', String(params.from));
    if (params?.to) u.searchParams.set('to', String(params.to));
    const res = await fetch(u.toString(), { cache: 'no-store' });
    if (!res.ok) throw new Error(await res.text());
    return (await res.json()) as {
      sessions: SessionSummary[];
      overview: OverviewSummary;
      top_rules: RuleSummary[];
      from: number;
      to: number;
    };
  }

  const u = new URL('http://local/api/sessions');
  if (params?.from) u.searchParams.set('from', String(params.from));
  if (params?.to) u.searchParams.set('to', String(params.to));
  const res = await fetch(`/api/sessions?${u.searchParams.toString()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await res.text());
  return (await res.json()) as {
    sessions: SessionSummary[];
    overview: OverviewSummary;
    top_rules: RuleSummary[];
    from: number;
    to: number;
  };
}

export async function getSessionEvents(sessionId: string) {
  const href = AUDITD_BASE_URL
    ? `${AUDITD_BASE_URL}/v1/sessions/${encodeURIComponent(sessionId)}/events`
    : `/api/sessions/${encodeURIComponent(sessionId)}/events`;
  const res = await fetch(href, { cache: 'no-store' });
  if (!res.ok) throw new Error(await res.text());
  return (await res.json()) as SessionReport;
}

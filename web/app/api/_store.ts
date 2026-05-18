export type EntityMap = Record<string, string[]>;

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
  entities?: EntityMap;
  domains?: string[];
  paths?: string[];
  prompt_redacted?: string;
  response_redacted?: string;
  raw_hash?: string;
  policy_pack?: string;
  policy_version?: string;
};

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
  events: Array<AuditEvent & {
    entities_json?: string;
    domains_json?: string;
    paths_json?: string;
  }>;
  unique_domains: string[];
  unique_paths: string[];
  unique_intents: string[];
  top_rules: RuleSummary[];
  compliance_note: string;
};

type Store = {
  nextId: number;
  events: AuditEvent[];
};

function getStore(): Store {
  const globalObject = globalThis as typeof globalThis & { __auditStore?: Store };
  if (!globalObject.__auditStore) {
    globalObject.__auditStore = { nextId: 1, events: [] };
  }
  return globalObject.__auditStore;
}

function normalizeAction(action: string | undefined) {
  const normalized = (action || "LOG").toUpperCase();
  if (
    normalized === "ALLOW" ||
    normalized === "DENY" ||
    normalized === "HUMAN_REVIEW" ||
    normalized === "LOG" ||
    normalized === "QUARANTINE" ||
    normalized === "RATE_LIMIT"
  ) {
    return normalized;
  }
  return "LOG";
}

function uniqueSorted(values: string[]) {
  return Array.from(new Set(values.filter(Boolean))).sort((left, right) => left.localeCompare(right));
}

function collectEntityTypes(events: AuditEvent[]) {
  const entityTypes: string[] = [];
  for (const event of events) {
    const keys = Object.keys(event.entities || {});
    entityTypes.push(...keys);
  }
  return uniqueSorted(entityTypes);
}

function collectPolicyPacks(events: AuditEvent[]) {
  return uniqueSorted(events.map((event) => event.policy_pack || "").filter(Boolean));
}

function average(values: number[]) {
  if (values.length === 0) {
    return undefined;
  }
  const total = values.reduce((sum, value) => sum + value, 0);
  return total / values.length;
}

function summarize(events: AuditEvent[], sessionId: string): SessionSummary | null {
  if (events.length === 0) {
    return null;
  }

  const sortedEvents = [...events].sort(
    (left, right) => left.timestamp_unix_ms - right.timestamp_unix_ms || left.id - right.id
  );
  const riskValues = sortedEvents
    .map((event) => event.risk_score)
    .filter((value): value is number => typeof value === "number");

  let allowCount = 0;
  let denyCount = 0;
  let reviewCount = 0;

  for (const event of sortedEvents) {
    if (event.action === "ALLOW") allowCount++;
    if (event.action === "DENY") denyCount++;
    if (event.action === "HUMAN_REVIEW") reviewCount++;
  }

  return {
    session_id: sessionId,
    start_unix_ms: sortedEvents[0].timestamp_unix_ms,
    end_unix_ms: sortedEvents[sortedEvents.length - 1].timestamp_unix_ms,
    allow_count: allowCount,
    deny_count: denyCount,
    review_count: reviewCount,
    blocked_count: denyCount + reviewCount,
    total_events: sortedEvents.length,
    max_risk: riskValues.length ? Math.max(...riskValues) : undefined,
    avg_risk: average(riskValues),
    entity_types: collectEntityTypes(sortedEvents),
    policy_packs: collectPolicyPacks(sortedEvents),
    last_action: sortedEvents[sortedEvents.length - 1].action
  };
}

function summarizeRules(events: AuditEvent[]) {
  const rules = new Map<string, RuleSummary>();
  for (const event of events) {
    const rule = event.rule_name || "unknown";
    const current = rules.get(rule) || { rule, denies: 0, reviews: 0, total: 0 };
    current.total++;
    if (event.action === "DENY") current.denies++;
    if (event.action === "HUMAN_REVIEW") current.reviews++;
    rules.set(rule, current);
  }
  return Array.from(rules.values())
    .sort(
      (left, right) =>
        right.denies + right.reviews - (left.denies + left.reviews) || right.total - left.total
    )
    .slice(0, 10);
}

function toSerializableEvent(event: AuditEvent) {
  return {
    ...event,
    entities_json: event.entities ? JSON.stringify(event.entities) : undefined,
    domains_json: event.domains?.length ? JSON.stringify(event.domains) : undefined,
    paths_json: event.paths?.length ? JSON.stringify(event.paths) : undefined
  };
}

function buildComplianceNote(summary: SessionSummary, topRules: RuleSummary[]) {
  const blockingRule = topRules.find((rule) => rule.denies > 0);
  const reviewRule = topRules.find((rule) => rule.reviews > 0);

  if (summary.blocked_count === 0) {
    return "No blocked or reviewed actions were recorded in this session.";
  }

  const fragments = [
    `${summary.blocked_count} policy intervention${summary.blocked_count === 1 ? "" : "s"} recorded`,
    `${summary.deny_count} denied`,
    `${summary.review_count} routed to human review`
  ];

  if (blockingRule) {
    fragments.push(`top blocking rule: ${blockingRule.rule}`);
  }
  if (reviewRule && reviewRule.rule !== blockingRule?.rule) {
    fragments.push(`top review rule: ${reviewRule.rule}`);
  }

  return fragments.join("; ") + ".";
}

export function ingest(inputEvents: Omit<AuditEvent, "id">[]) {
  const store = getStore();
  const inserted: AuditEvent[] = [];
  for (const event of inputEvents) {
    const normalizedEvent: AuditEvent = {
      id: store.nextId++,
      ...event,
      action: normalizeAction(event.action),
      domains: event.domains ? [...event.domains] : [],
      paths: event.paths ? [...event.paths] : [],
      entities: event.entities ? { ...event.entities } : {}
    };
    store.events.push(normalizedEvent);
    inserted.push(normalizedEvent);
  }
  return inserted;
}

export function listAll() {
  return [...getStore().events];
}

export function bySession(sessionId: string) {
  return listAll()
    .filter((event) => event.session_id === sessionId)
    .sort((left, right) => left.timestamp_unix_ms - right.timestamp_unix_ms || left.id - right.id);
}

export function listSessionSummaries(from: number, to: number) {
  const events = listAll().filter(
    (event) => event.timestamp_unix_ms >= from && event.timestamp_unix_ms <= to
  );
  const grouped = new Map<string, AuditEvent[]>();

  for (const event of events) {
    const current = grouped.get(event.session_id) || [];
    current.push(event);
    grouped.set(event.session_id, current);
  }

  return Array.from(grouped.entries())
    .map(([sessionId, groupedEvents]) => summarize(groupedEvents, sessionId))
    .filter((summary): summary is SessionSummary => Boolean(summary))
    .sort((left, right) => right.end_unix_ms - left.end_unix_ms)
    .slice(0, 200);
}

export function getOverview(from: number, to: number): OverviewSummary {
  const sessionSummaries = listSessionSummaries(from, to);
  const totalSessions = sessionSummaries.length;
  const totalEvents = sessionSummaries.reduce((sum, session) => sum + session.total_events, 0);
  const blockedEvents = sessionSummaries.reduce((sum, session) => sum + session.blocked_count, 0);
  const humanReviews = sessionSummaries.reduce((sum, session) => sum + session.review_count, 0);
  const maxRiskValues = sessionSummaries
    .map((session) => session.max_risk)
    .filter((value): value is number => typeof value === "number");

  return {
    total_sessions: totalSessions,
    total_events: totalEvents,
    blocked_events: blockedEvents,
    human_reviews: humanReviews,
    average_block_rate: totalEvents === 0 ? 0 : blockedEvents / totalEvents,
    max_risk: maxRiskValues.length ? Math.max(...maxRiskValues) : undefined
  };
}

export function getTopRules(from: number, to: number) {
  const events = listAll().filter(
    (event) => event.timestamp_unix_ms >= from && event.timestamp_unix_ms <= to
  );
  return summarizeRules(events);
}

export function getSessionReport(sessionId: string): SessionReport | null {
  const events = bySession(sessionId);
  const summary = summarize(events, sessionId);
  if (!summary) {
    return null;
  }

  const uniqueDomains = uniqueSorted(events.flatMap((event) => event.domains || []));
  const uniquePaths = uniqueSorted(events.flatMap((event) => event.paths || []));
  const uniqueIntents = uniqueSorted(events.map((event) => event.intent_detected || "").filter(Boolean));
  const topRules = summarizeRules(events);

  return {
    summary,
    events: events.map(toSerializableEvent),
    unique_domains: uniqueDomains,
    unique_paths: uniquePaths,
    unique_intents: uniqueIntents,
    top_rules: topRules,
    compliance_note: buildComplianceNote(summary, topRules)
  };
}

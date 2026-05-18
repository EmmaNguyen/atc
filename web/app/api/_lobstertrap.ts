type LobsterTrapDetected = {
  intent_category?: string;
  risk_score?: number;
  target_paths?: string[];
  target_domains?: string[];
  contains_credentials?: boolean;
  contains_pii?: boolean;
  contains_exfiltration?: boolean;
  contains_injection_patterns?: boolean;
  contains_sensitive_paths?: boolean;
  contains_system_commands?: boolean;
};

type LobsterTrapDeclared = {
  declared_intent?: string;
  declared_paths?: string[];
  agent_id?: string;
};

type LobsterTrapPhase = {
  declared?: LobsterTrapDeclared;
  detected?: LobsterTrapDetected;
  mismatches?: string[];
  action?: string;
  matched_rule?: string;
};

type LobsterTrapEnvelope = {
  request_id?: string;
  verdict?: string;
  ingress?: LobsterTrapPhase;
  egress?: LobsterTrapPhase;
};

type LobsterTrapResponse = {
  _lobstertrap?: LobsterTrapEnvelope;
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

type LobsterTrapAuditLog = {
  request_id?: string;
  direction?: string;
  action?: string;
  matched_rule?: string;
  metadata?: LobsterTrapDetected;
  declared?: LobsterTrapDeclared;
  mismatches?: string[];
};

function ensureArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function buildEntities(detected?: LobsterTrapDetected) {
  if (!detected) {
    return {};
  }

  const entities: Record<string, string[]> = {};

  if (detected.contains_pii) {
    entities.pii = ['detected'];
  }
  if (detected.contains_credentials) {
    entities.secrets = ['detected'];
  }
  if (detected.contains_exfiltration) {
    entities.exfiltration = ['detected'];
  }
  if (detected.contains_injection_patterns) {
    entities.injection = ['detected'];
  }
  if (detected.contains_sensitive_paths) {
    entities.sensitive_paths = ['detected'];
  }
  if (detected.contains_system_commands) {
    entities.system_commands = ['detected'];
  }

  return entities;
}

function buildPromptSummary(declared?: LobsterTrapDeclared, mismatches?: string[]) {
  const parts: string[] = [];
  if (declared?.declared_intent) {
    parts.push(`declared_intent=${declared.declared_intent}`);
  }
  if (declared?.declared_paths?.length) {
    parts.push(`declared_paths=${declared.declared_paths.join(', ')}`);
  }
  if (mismatches?.length) {
    parts.push(`mismatches=${mismatches.join('; ')}`);
  }
  return parts.join('\n') || undefined;
}

function buildResponseSummary(phase?: LobsterTrapPhase, verdict?: string) {
  const parts: string[] = [];
  if (phase?.detected?.intent_category) {
    parts.push(`detected_intent=${phase.detected.intent_category}`);
  }
  if (typeof phase?.detected?.risk_score === 'number') {
    parts.push(`risk_score=${phase.detected.risk_score.toFixed(2)}`);
  }
  if (phase?.matched_rule) {
    parts.push(`matched_rule=${phase.matched_rule}`);
  }
  if (verdict) {
    parts.push(`verdict=${verdict}`);
  }
  return parts.join('\n') || undefined;
}

function normalizeAction(action?: string, fallback?: string) {
  return String(action || fallback || 'LOG').toUpperCase();
}

function phaseToEvent(input: {
  sessionId: string;
  agentId: string;
  phaseName: 'ingress' | 'egress';
  phase?: LobsterTrapPhase;
  verdict?: string;
  timestamp: number;
  policyPack?: string;
  policyVersion?: string;
  rawHash?: string;
  responseContent?: string;
}) {
  const { phase, verdict } = input;
  if (!phase) {
    return null;
  }

  return {
    timestamp_unix_ms: input.timestamp,
    session_id: input.sessionId,
    agent_id: input.agentId,
    action: normalizeAction(phase.action, verdict),
    rule_name: phase.matched_rule,
    risk_score: phase.detected?.risk_score,
    intent_detected: phase.detected?.intent_category,
    entities: buildEntities(phase.detected),
    domains: ensureArray(phase.detected?.target_domains),
    paths: ensureArray(phase.detected?.target_paths).length
      ? ensureArray(phase.detected?.target_paths)
      : ensureArray(phase.declared?.declared_paths),
    prompt_redacted: input.phaseName === 'ingress' ? buildPromptSummary(phase.declared, phase.mismatches) : undefined,
    response_redacted:
      input.phaseName === 'egress'
        ? input.responseContent || buildResponseSummary(phase, verdict)
        : buildResponseSummary(phase, verdict),
    raw_hash: input.rawHash,
    policy_pack: input.policyPack,
    policy_version: input.policyVersion
  };
}

export function normalizeLobsterTrapResponse(
  response: LobsterTrapResponse,
  options?: { policyPack?: string; policyVersion?: string; timestamp?: number }
) {
  const envelope = response._lobstertrap;
  if (!envelope?.request_id) {
    return [];
  }

  const timestamp = options?.timestamp ?? Date.now();
  const agentId =
    envelope.ingress?.declared?.agent_id ||
    envelope.egress?.declared?.agent_id ||
    'lobstertrap-agent';
  const responseContent = response.choices?.[0]?.message?.content;
  const rawHash = envelope.request_id;

  const ingressEvent = phaseToEvent({
    sessionId: envelope.request_id,
    agentId,
    phaseName: 'ingress',
    phase: envelope.ingress,
    verdict: envelope.verdict,
    timestamp,
    policyPack: options?.policyPack,
    policyVersion: options?.policyVersion,
    rawHash
  });

  const egressEvent = phaseToEvent({
    sessionId: envelope.request_id,
    agentId,
    phaseName: 'egress',
    phase: envelope.egress,
    verdict: envelope.verdict,
    timestamp: timestamp + 1,
    policyPack: options?.policyPack,
    policyVersion: options?.policyVersion,
    rawHash,
    responseContent
  });

  return [ingressEvent, egressEvent].filter(Boolean);
}

export function normalizeLobsterTrapAuditLog(
  log: LobsterTrapAuditLog,
  options?: { policyPack?: string; policyVersion?: string; timestamp?: number }
) {
  if (!log.request_id) {
    return null;
  }

  const timestamp = options?.timestamp ?? Date.now();
  const detected = log.metadata;
  const promptSummary = buildPromptSummary(log.declared, log.mismatches);

  return {
    timestamp_unix_ms: timestamp,
    session_id: log.request_id,
    agent_id: log.declared?.agent_id || 'lobstertrap-agent',
    action: normalizeAction(log.action),
    rule_name: log.matched_rule,
    risk_score: detected?.risk_score,
    intent_detected: detected?.intent_category,
    entities: buildEntities(detected),
    domains: ensureArray(detected?.target_domains),
    paths: ensureArray(detected?.target_paths).length
      ? ensureArray(detected?.target_paths)
      : ensureArray(log.declared?.declared_paths),
    prompt_redacted: log.direction === 'ingress' ? promptSummary : undefined,
    response_redacted: buildResponseSummary(
      { detected, mismatches: log.mismatches, declared: log.declared, action: log.action, matched_rule: log.matched_rule },
      log.action
    ),
    raw_hash: log.request_id,
    policy_pack: options?.policyPack,
    policy_version: options?.policyVersion
  };
}

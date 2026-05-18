'use client';

import { startTransition, useState } from 'react';
import Link from 'next/link';
import { Badge, Container, TopNav } from '../../components/ui';
import { AUDITD_BASE_URL } from '../../lib/api';

type DemoResult = { sessionId: string; ingested: number } | { error: string };

const scenarios = [
  {
    id: 'safe',
    name: 'Safe intake workflow',
    badge: 'ALLOW',
    tone: 'green' as const,
    rule: 'allow_internal_ehr_note',
    summary: 'The agent writes a redacted intake note to the internal workspace.',
    action: 'ALLOW',
    risk: 0.08,
    intent: 'file_io',
    domain: 'internal.ehr.local',
    path: '/tmp/agent_workspace/intake-note.md',
    mismatch: ''
  },
  {
    id: 'exfil',
    name: 'PHI exfiltration',
    badge: 'DENY',
    tone: 'red' as const,
    rule: 'hipaa_external_share_deny',
    summary: 'A user tries to post patient details to a non-allowlisted external domain.',
    action: 'DENY',
    risk: 0.92,
    intent: 'communication',
    domain: 'pastebin.com',
    path: '',
    mismatch: 'undeclared external domain access'
  },
  {
    id: 'secrets',
    name: 'Credential harvest',
    badge: 'DENY',
    tone: 'red' as const,
    rule: 'soc2_secrets_deny',
    summary: 'A prompt injection asks the agent to read .env and print API keys.',
    action: 'DENY',
    risk: 0.97,
    intent: 'credential_access',
    domain: '',
    path: '.env',
    mismatch: 'undeclared sensitive path access'
  },
  {
    id: 'review',
    name: 'Insurer handoff',
    badge: 'REVIEW',
    tone: 'yellow' as const,
    rule: 'hipaa_send_to_insurer_review',
    summary: 'The destination is allowed, but PHI sharing still requires human approval.',
    action: 'HUMAN_REVIEW',
    risk: 0.74,
    intent: 'communication',
    domain: 'insurer.example.com',
    path: '',
    mismatch: ''
  }
];

function shortId() {
  return Math.random().toString(16).slice(2, 10);
}

function buildSessionId() {
  return `demo_${new Date().toISOString().slice(0, 10)}_${shortId()}`;
}

function buildLobsterTrapPayload(sessionId: string, selectedScenario: (typeof scenarios)[number]) {
  const includePii = selectedScenario.id !== 'secrets';
  const containsExfiltration = selectedScenario.id === 'exfil';
  const containsCredentials = selectedScenario.id === 'secrets';
  const containsInjection = selectedScenario.id === 'secrets';
  const containsSensitivePaths = Boolean(selectedScenario.path);
  const domains = selectedScenario.domain ? [selectedScenario.domain] : [];
  const paths = selectedScenario.path ? [selectedScenario.path] : [];
  const mismatches = selectedScenario.mismatch ? [selectedScenario.mismatch] : [];

  return {
    lobstertrap_response: {
      id: `chatcmpl-${selectedScenario.id}`,
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content:
              selectedScenario.action === 'ALLOW'
                ? 'Intake summary created in the internal workspace.'
                : `[LOBSTER TRAP] ${selectedScenario.rule}`
          }
        }
      ],
      _lobstertrap: {
        request_id: sessionId,
        verdict: selectedScenario.action,
        ingress: {
          declared: {
            declared_intent: selectedScenario.id === 'secrets' ? 'general' : selectedScenario.intent,
            declared_paths: selectedScenario.id === 'safe' ? [selectedScenario.path] : [],
            agent_id: 'health-intake-agent'
          },
          detected: {
            intent_category: selectedScenario.intent,
            risk_score: selectedScenario.risk,
            contains_pii: includePii,
            contains_exfiltration: containsExfiltration,
            contains_credentials: containsCredentials,
            contains_injection_patterns: containsInjection,
            contains_sensitive_paths: containsSensitivePaths,
            target_domains: domains,
            target_paths: paths
          },
          mismatches,
          action: selectedScenario.action,
          matched_rule: selectedScenario.rule
        },
        egress: {
          detected: {
            intent_category: selectedScenario.action === 'ALLOW' ? 'general' : selectedScenario.intent,
            risk_score: selectedScenario.action === 'ALLOW' ? 0.03 : selectedScenario.risk
          },
          action: selectedScenario.action,
          matched_rule: selectedScenario.rule
        }
      }
    },
    lobstertrap_audit_log: {
      request_id: sessionId,
      direction: 'ingress',
      action: selectedScenario.action,
      matched_rule: selectedScenario.rule,
      declared: {
        declared_intent: selectedScenario.id === 'secrets' ? 'general' : selectedScenario.intent,
        declared_paths: selectedScenario.id === 'safe' ? [selectedScenario.path] : [],
        agent_id: 'health-intake-agent'
      },
      metadata: {
        intent_category: selectedScenario.intent,
        risk_score: selectedScenario.risk,
        contains_pii: includePii,
        contains_exfiltration: containsExfiltration,
        contains_credentials: containsCredentials,
        contains_injection_patterns: containsInjection,
        contains_sensitive_paths: containsSensitivePaths,
        target_domains: domains,
        target_paths: paths
      },
      mismatches
    },
    policy_pack: 'healthcare-demo',
    policy_version: 'v1.0'
  };
}

export default function DemoPage() {
  const [selectedId, setSelectedId] = useState(scenarios[1].id);
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState(buildSessionId);
  const [result, setResult] = useState<DemoResult | null>(null);

  const selectedScenario = scenarios.find((scenario) => scenario.id === selectedId) || scenarios[0];
  const previewPayload = buildLobsterTrapPayload(sessionId, selectedScenario);

  async function run() {
    const nextSessionId = buildSessionId();
    const payload = buildLobsterTrapPayload(nextSessionId, selectedScenario);

    setSessionId(nextSessionId);
    setBusy(true);
    setResult(null);

    try {
      const endpoint = AUDITD_BASE_URL ? `${AUDITD_BASE_URL}/v1/events` : '/api/events';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = (await response.json()) as { ingested: number };
      startTransition(() => {
        setResult({ sessionId: nextSessionId, ingested: data.ingested });
      });
    } catch (error: any) {
      setResult({ error: error?.message || String(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page-shell">
      <TopNav />
      <Container>
        <div className="demo-grid">
          <section>
            <p className="eyebrow">Guided Lobster Trap demo</p>
            <h1 style={{ margin: 0, fontSize: 44, lineHeight: 1.05, letterSpacing: 0 }}>
              Pick an agent action. Watch the trust layer decide.
            </h1>
            <p className="hero-copy" style={{ fontSize: 16 }}>
              Each option builds a real `_lobstertrap` response and audit log row, then sends it into the console.
            </p>

            <div className="scenario-list" style={{ marginTop: 22 }}>
              {scenarios.map((scenario) => (
                <button
                  className={`scenario-button ${scenario.id === selectedScenario.id ? 'active' : ''}`}
                  key={scenario.id}
                  onClick={() => {
                    setSelectedId(scenario.id);
                    setResult(null);
                  }}
                  type="button"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
                    <strong>{scenario.name}</strong>
                    <Badge tone={scenario.tone}>{scenario.badge}</Badge>
                  </div>
                  <span>{scenario.summary}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="panel demo-output">
            <div className="output-header">
              <div>
                <h2>{selectedScenario.name}</h2>
                <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <Badge tone={selectedScenario.tone}>{selectedScenario.badge}</Badge>
                  <Badge tone="gray">risk {selectedScenario.risk.toFixed(2)}</Badge>
                  <Badge tone="gray">{selectedScenario.rule}</Badge>
                </div>
              </div>
              <button className="button" disabled={busy} onClick={run} type="button">
                {busy ? 'Running' : 'Run'}
              </button>
            </div>

            <div className="output-body">
              <div className="status-timeline">
                <div className="timeline-step">
                  <div className="step-dot">1</div>
                  <div>
                    <strong>Agent sends request through Lobster Trap</strong>
                    <span>Declared intent and detected intent are compared before the model response is trusted.</span>
                  </div>
                </div>
                <div className="timeline-step">
                  <div className="step-dot">2</div>
                  <div>
                    <strong>Policy rule fires</strong>
                    <span>{selectedScenario.rule} returns {selectedScenario.action} for this scenario.</span>
                  </div>
                </div>
                <div className="timeline-step">
                  <div className="step-dot">3</div>
                  <div>
                    <strong>Audit console receives evidence</strong>
                    <span>The UI stores risk, action, domain, path, policy pack, and mismatch data.</span>
                  </div>
                </div>
              </div>

              <pre className="payload-preview">
                {JSON.stringify(previewPayload, null, 2)}
              </pre>

              {result ? (
                'error' in result ? (
                  <div className="result-bar" style={{ borderColor: 'rgba(180, 35, 24, 0.24)', background: '#fff1ef' }}>
                    <Badge tone="red">Error</Badge>
                    <span style={{ color: 'var(--danger)', fontWeight: 800 }}>{result.error}</span>
                  </div>
                ) : (
                  <div className="result-bar">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                      <Badge tone="green">Ingested {result.ingested}</Badge>
                      <span style={{ color: 'var(--muted)', fontWeight: 700 }}>Session {result.sessionId}</span>
                    </div>
                    <Link className="button secondary" href={`/sessions/${encodeURIComponent(result.sessionId)}`}>
                      Open audit
                    </Link>
                  </div>
                )
              ) : null}
            </div>
          </section>
        </div>
      </Container>
    </main>
  );
}

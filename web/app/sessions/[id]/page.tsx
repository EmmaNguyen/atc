'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Container, TopNav, Card, Badge } from '../../../components/ui';
import type { AuditEvent, SessionReport } from '../../../lib/api';
import { AUDITD_BASE_URL, getSessionEvents } from '../../../lib/api';

function fmt(ms: number) {
  return new Date(ms).toLocaleString();
}

function tone(action: string) {
  if (action === 'ALLOW') return 'green';
  if (action === 'DENY') return 'red';
  if (action === 'HUMAN_REVIEW') return 'yellow';
  return 'gray';
}

export default function SessionDetailPage({ params }: { params: { id: string } }) {
  const sessionId = decodeURIComponent(params.id);
  const [report, setReport] = useState<SessionReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    getSessionEvents(sessionId)
      .then((r) => {
        if (!mounted) return;
        setReport(r);
      })
      .catch((e: any) => {
        if (!mounted) return;
        setError(e?.message || String(e));
      });
    return () => {
      mounted = false;
    };
  }, [sessionId]);

  const jsonHref = AUDITD_BASE_URL
    ? `${AUDITD_BASE_URL}/v1/export/session/${encodeURIComponent(sessionId)}.json`
    : `/api/export/session/${encodeURIComponent(sessionId)}.json`;
  const csvHref = AUDITD_BASE_URL
    ? `${AUDITD_BASE_URL}/v1/export/session/${encodeURIComponent(sessionId)}.csv`
    : `/api/export/session/${encodeURIComponent(sessionId)}.csv`;
  const summary = report?.summary;
  const events: AuditEvent[] = report?.events || [];

  return (
    <div style={{ minHeight: '100vh', background: '#fafafa' }}>
      <TopNav />
      <Container>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)' }}>
              <Link href="/sessions" style={{ color: 'inherit' }}>Audit</Link> / Session
            </div>
            <h2 style={{ margin: '6px 0 0 0' }}>{sessionId}</h2>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href={jsonHref} style={{ textDecoration: 'none', padding: '9px 12px', borderRadius: 10, background: 'white', border: '1px solid rgba(0,0,0,0.12)', color: 'black', fontWeight: 650, fontSize: 13 }}>
              Export JSON
            </a>
            <a href={csvHref} style={{ textDecoration: 'none', padding: '9px 12px', borderRadius: 10, background: 'white', border: '1px solid rgba(0,0,0,0.12)', color: 'black', fontWeight: 650, fontSize: 13 }}>
              Export CSV
            </a>
          </div>
        </div>

        {summary ? (
          <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
            <Card>
              <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', fontWeight: 700 }}>Total decisions</div>
              <div style={{ marginTop: 8, fontSize: 28, fontWeight: 800 }}>{summary.total_events}</div>
            </Card>
            <Card>
              <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', fontWeight: 700 }}>Blocked or reviewed</div>
              <div style={{ marginTop: 8, fontSize: 28, fontWeight: 800 }}>{summary.blocked_count}</div>
            </Card>
            <Card>
              <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', fontWeight: 700 }}>Max risk</div>
              <div style={{ marginTop: 8, fontSize: 28, fontWeight: 800 }}>{summary.max_risk?.toFixed(2) || 'n/a'}</div>
            </Card>
            <Card>
              <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', fontWeight: 700 }}>Average risk</div>
              <div style={{ marginTop: 8, fontSize: 28, fontWeight: 800 }}>{summary.avg_risk?.toFixed(2) || 'n/a'}</div>
            </Card>
          </div>
        ) : null}

        {error ? (
          <div style={{ marginTop: 12 }}>
            <Card>
              <div style={{ fontWeight: 700 }}>Error loading session</div>
              <div style={{ marginTop: 6, whiteSpace: 'pre-wrap', fontFamily: 'ui-monospace, monospace', fontSize: 12 }}>{error}</div>
            </Card>
          </div>
        ) : null}

        {report ? (
          <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(280px, 1fr)', gap: 12, alignItems: 'start' }}>
            <div style={{ display: 'grid', gap: 10 }}>
              <Card>
                <div style={{ fontWeight: 700 }}>Audit note</div>
                <div style={{ marginTop: 8, color: 'rgba(0,0,0,0.76)', lineHeight: 1.55, fontSize: 14 }}>
                  {report.compliance_note}
                </div>
                <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {summary?.policy_packs.map((pack) => (
                    <Badge key={pack} tone="gray">{pack}</Badge>
                  ))}
                  {report.unique_intents.map((intent) => (
                    <Badge key={intent} tone="gray">{intent}</Badge>
                  ))}
                </div>
              </Card>

              <div style={{ display: 'grid', gap: 10 }}>
                {events.map((e) => (
                  <Card key={e.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                        <Badge tone={tone(e.action) as any}>{e.action}</Badge>
                        <div style={{ fontWeight: 700 }}>{e.rule_name || '—'}</div>
                        {typeof e.risk_score === 'number' ? <Badge tone="gray">risk {e.risk_score.toFixed(2)}</Badge> : null}
                        {e.intent_detected ? <Badge tone="gray">intent {e.intent_detected}</Badge> : null}
                      </div>
                      <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)' }}>{fmt(e.timestamp_unix_ms)}</div>
                    </div>

                    <div style={{ marginTop: 10, display: 'grid', gap: 8 }}>
                      {e.prompt_redacted ? (
                        <div>
                          <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', fontWeight: 700 }}>Prompt (redacted)</div>
                          <div style={{ marginTop: 4, whiteSpace: 'pre-wrap', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace', fontSize: 12, color: 'rgba(0,0,0,0.82)' }}>
                            {e.prompt_redacted}
                          </div>
                        </div>
                      ) : null}
                      {e.response_redacted ? (
                        <div>
                          <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', fontWeight: 700 }}>Response (redacted)</div>
                          <div style={{ marginTop: 4, whiteSpace: 'pre-wrap', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace', fontSize: 12, color: 'rgba(0,0,0,0.82)' }}>
                            {e.response_redacted}
                          </div>
                        </div>
                      ) : null}

                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 12, color: 'rgba(0,0,0,0.72)' }}>
                        <div>agent: <span style={{ fontFamily: 'ui-monospace, monospace' }}>{e.agent_id}</span></div>
                        {e.policy_pack ? <div>pack: <span style={{ fontFamily: 'ui-monospace, monospace' }}>{e.policy_pack}</span></div> : null}
                        {e.policy_version ? <div>ver: <span style={{ fontFamily: 'ui-monospace, monospace' }}>{e.policy_version}</span></div> : null}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              <Card>
                <div style={{ fontWeight: 700 }}>Session evidence</div>
                <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {summary?.entity_types.map((entityType) => (
                    <Badge key={entityType} tone="gray">{entityType}</Badge>
                  ))}
                </div>
                {report.unique_domains.length > 0 ? (
                  <div style={{ marginTop: 12 }}>
                    <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', fontWeight: 700 }}>Domains</div>
                    <div style={{ marginTop: 6, display: 'grid', gap: 6 }}>
                      {report.unique_domains.map((domain) => (
                        <div key={domain} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12 }}>{domain}</div>
                      ))}
                    </div>
                  </div>
                ) : null}
                {report.unique_paths.length > 0 ? (
                  <div style={{ marginTop: 12 }}>
                    <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', fontWeight: 700 }}>Sensitive paths referenced</div>
                    <div style={{ marginTop: 6, display: 'grid', gap: 6 }}>
                      {report.unique_paths.map((path) => (
                        <div key={path} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12 }}>{path}</div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </Card>

              <Card>
                <div style={{ fontWeight: 700 }}>Top rules in this session</div>
                <div style={{ marginTop: 10, display: 'grid', gap: 10 }}>
                  {report.top_rules.map((rule) => (
                    <div key={rule.rule} style={{ borderTop: '1px solid rgba(0,0,0,0.08)', paddingTop: 10 }}>
                      <div style={{ fontWeight: 650 }}>{rule.rule}</div>
                      <div style={{ marginTop: 6, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <Badge tone="red">DENY {rule.denies}</Badge>
                        <Badge tone="yellow">REVIEW {rule.reviews}</Badge>
                        <Badge tone="gray">TOTAL {rule.total}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        ) : null}

      </Container>
    </div>
  );
}

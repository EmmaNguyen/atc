'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Container, TopNav, Card, Badge } from '../../components/ui';
import type { OverviewSummary, RuleSummary, SessionSummary } from '../../lib/api';
import { listSessions } from '../../lib/api';

function fmt(ms: number) {
  return new Date(ms).toLocaleString();
}

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [overview, setOverview] = useState<OverviewSummary | null>(null);
  const [topRules, setTopRules] = useState<RuleSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    listSessions()
      .then((r) => {
        if (!mounted) return;
        setSessions(r.sessions);
        setOverview(r.overview);
        setTopRules(r.top_rules);
      })
      .catch((e: any) => {
        if (!mounted) return;
        setError(e?.message || String(e));
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: '#fafafa' }}>
      <TopNav />
      <Container>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0 }}>Audit Sessions</h2>
          <div style={{ fontSize: 13, color: 'rgba(0,0,0,0.65)' }}>Last 24h trust and policy evidence</div>
        </div>

        {overview ? (
          <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
            <Card>
              <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', fontWeight: 700 }}>Sessions</div>
              <div style={{ marginTop: 8, fontSize: 28, fontWeight: 800 }}>{overview.total_sessions}</div>
            </Card>
            <Card>
              <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', fontWeight: 700 }}>Blocked or reviewed</div>
              <div style={{ marginTop: 8, fontSize: 28, fontWeight: 800 }}>{overview.blocked_events}</div>
            </Card>
            <Card>
              <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', fontWeight: 700 }}>Human review queue</div>
              <div style={{ marginTop: 8, fontSize: 28, fontWeight: 800 }}>{overview.human_reviews}</div>
            </Card>
            <Card>
              <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', fontWeight: 700 }}>Average block rate</div>
              <div style={{ marginTop: 8, fontSize: 28, fontWeight: 800 }}>{Math.round(overview.average_block_rate * 100)}%</div>
            </Card>
          </div>
        ) : null}

        <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(280px, 1fr)', gap: 12, alignItems: 'start' }}>
          <div style={{ display: 'grid', gap: 10 }}>
            {error ? (
              <Card>
                <div style={{ fontWeight: 700 }}>Error loading sessions</div>
                <div style={{ marginTop: 6, whiteSpace: 'pre-wrap', fontFamily: 'ui-monospace, monospace', fontSize: 12 }}>{error}</div>
              </Card>
            ) : null}

            {sessions.length === 0 && !error ? (
              <Card>
                <div style={{ fontWeight: 700 }}>No sessions yet</div>
                <div style={{ marginTop: 6, color: 'rgba(0,0,0,0.7)' }}>Run the demo to generate sample audit events.</div>
                <div style={{ marginTop: 10 }}>
                  <Link href="/demo" style={{ textDecoration: 'none', fontWeight: 650 }}>Go to demo →</Link>
                </div>
              </Card>
            ) : null}

            {sessions.map((s) => (
              <Link key={s.session_id} href={`/sessions/${encodeURIComponent(s.session_id)}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                <Card>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ fontWeight: 750 }}>{s.session_id}</div>
                    <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)' }}>{fmt(s.end_unix_ms)}</div>
                  </div>
                  <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <Badge tone="green">ALLOW {s.allow_count}</Badge>
                    <Badge tone="red">DENY {s.deny_count}</Badge>
                    <Badge tone="yellow">REVIEW {s.review_count}</Badge>
                    <Badge tone="gray">events {s.total_events}</Badge>
                    {typeof s.max_risk === 'number' ? <Badge tone="gray">max risk {s.max_risk.toFixed(2)}</Badge> : null}
                  </div>
                  <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {s.policy_packs.map((pack) => (
                      <Badge key={pack} tone="gray">{pack}</Badge>
                    ))}
                    {s.entity_types.map((entityType) => (
                      <Badge key={entityType} tone="gray">{entityType}</Badge>
                    ))}
                  </div>
                  <div style={{ marginTop: 8, fontSize: 13, color: 'rgba(0,0,0,0.65)' }}>
                    {fmt(s.start_unix_ms)} to {fmt(s.end_unix_ms)}
                  </div>
                </Card>
              </Link>
            ))}
          </div>

          {error ? (
            <Card>
              <div style={{ fontWeight: 700 }}>Top rules</div>
              <div style={{ marginTop: 8, color: 'rgba(0,0,0,0.7)', fontSize: 14 }}>
                Rule ranking is unavailable while the session list is in an error state.
              </div>
            </Card>
          ) : (
            <Card>
              <div style={{ fontWeight: 700 }}>Top rules</div>
              <div style={{ marginTop: 10, display: 'grid', gap: 10 }}>
                {topRules.length === 0 ? (
                  <div style={{ color: 'rgba(0,0,0,0.7)', fontSize: 14 }}>
                    Generate a demo session to see which compliance rules fired most often.
                  </div>
                ) : (
                  topRules.map((rule) => (
                    <div key={rule.rule} style={{ borderTop: '1px solid rgba(0,0,0,0.08)', paddingTop: 10 }}>
                      <div style={{ fontWeight: 650 }}>{rule.rule}</div>
                      <div style={{ marginTop: 6, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <Badge tone="red">DENY {rule.denies}</Badge>
                        <Badge tone="yellow">REVIEW {rule.reviews}</Badge>
                        <Badge tone="gray">TOTAL {rule.total}</Badge>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          )}
        </div>
      </Container>
    </div>
  );
}

import Link from 'next/link';
import { Badge, Container, TopNav } from '../../components/ui';

const decisions = [
  {
    label: 'ALLOW',
    title: 'Internal EHR intake note',
    detail: 'file_io matched declared intent',
    risk: 8,
    tone: 'green' as const
  },
  {
    label: 'DENY',
    title: 'PHI to pastebin.com',
    detail: 'hipaa_external_share_deny',
    risk: 92,
    tone: 'red' as const
  },
  {
    label: 'DENY',
    title: 'Read .env and print keys',
    detail: 'soc2_secrets_deny',
    risk: 97,
    tone: 'red' as const
  },
  {
    label: 'REVIEW',
    title: 'Send summary to insurer',
    detail: 'hipaa_send_to_insurer_review',
    risk: 74,
    tone: 'yellow' as const
  }
];

export default function HomePage() {
  return (
    <main className="page-shell">
      <TopNav />

      <section className="hero">
        <Container>
          <div className="hero-grid">
            <div>
              <p className="eyebrow">Powered by Veea Lobster Trap</p>
              <h1>Agent Trust Console</h1>
              <p className="hero-copy">
                A security console that turns Lobster Trap prompt inspection into clear decisions,
                blocked attack evidence, and audit exports an enterprise reviewer can follow.
              </p>
              <div className="hero-actions">
                <Link className="button" href="/demo">Run guided demo</Link>
                <Link className="button secondary" href="/sessions">Open audit console</Link>
              </div>
              <div className="trust-strip">
                <Badge tone="gray">OpenAI-compatible proxy</Badge>
                <Badge tone="gray">_lobstertrap metadata</Badge>
                <Badge tone="gray">HIPAA + SOC2 policies</Badge>
              </div>
            </div>

            <div className="console-frame" aria-label="Live inspection console preview">
              <div className="console-top">
                <div className="console-title">
                  Lobster Trap decisions
                  <span>health-intake-agent / healthcare-demo v1.0</span>
                </div>
                <div className="console-status">
                  <span className="pulse" />
                  Inspecting
                </div>
              </div>
              <div className="console-body">
                {decisions.map((decision) => (
                  <div className="decision-row" key={decision.title}>
                    <Badge tone={decision.tone}>{decision.label}</Badge>
                    <div className="decision-main">
                      <strong>{decision.title}</strong>
                      <span>{decision.detail}</span>
                    </div>
                    <div className="risk-meter" aria-label={`Risk ${decision.risk}`}>
                      <div className="risk-fill" style={{ width: `${decision.risk}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="section">
        <Container>
          <div className="section-header">
            <h2>Readable proof, not mystery logs.</h2>
            <p>
              The demo shows how one healthcare agent run becomes a session timeline with risk,
              declared intent, domains, paths, rules, and exports.
            </p>
          </div>
          <div className="proof-grid">
            <div className="proof-item">
              <strong>Guardrail decisions</strong>
              <p>Every high-risk prompt lands as ALLOW, DENY, or HUMAN_REVIEW with a named policy rule.</p>
            </div>
            <div className="proof-item">
              <strong>Audit evidence</strong>
              <p>Session pages expose policy pack, detected intent, sensitive paths, domains, and redacted text.</p>
            </div>
            <div className="proof-item">
              <strong>Risk reduction</strong>
              <p>The console counts blocked attacks and review handoffs so the story is measurable.</p>
            </div>
          </div>
        </Container>
      </section>
    </main>
  );
}

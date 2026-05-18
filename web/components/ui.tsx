import Link from 'next/link';
import type { ReactNode } from 'react';

export function Container({ children }: { children: ReactNode }) {
  return <div className="container">{children}</div>;
}

export function TopNav() {
  return (
    <div className="top-nav">
      <div className="container">
        <div className="top-nav-inner">
          <Link href="/" className="brand-link">
            <span className="brand-mark">AT</span>
            <span>Agent Trust Console</span>
          </Link>
          <div className="nav-links">
            <Link href="/demo" className="nav-link">Demo</Link>
            <Link href="/sessions" className="nav-link">Audit</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Badge({ children, tone }: { children: ReactNode; tone: 'green' | 'red' | 'yellow' | 'gray' }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function Card({ children }: { children: ReactNode }) {
  return <div className="panel" style={{ padding: 16 }}>{children}</div>;
}

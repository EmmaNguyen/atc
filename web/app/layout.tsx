import type { ReactNode } from 'react';
import './globals.css';

export const metadata = {
  title: 'Agent Trust Console',
  description: 'Compliance-ready agent audit + policy observability demo'
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

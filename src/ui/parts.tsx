// Small shared building blocks for pages. A real page stands on a light sheet of the wheel
// (data-sheet="light"), so default dark-on-light colours work in light and dark mode alike.
import type { CSSProperties, ReactNode } from 'react';

const page: CSSProperties = {
  maxWidth: 480,
  margin: '0 auto',
  padding: 16,
  fontFamily: 'system-ui, sans-serif',
  fontSize: 16,
  lineHeight: 1.5,
};

const card: CSSProperties = {
  border: '1px solid #8886',
  borderRadius: 8,
  padding: 16,
  margin: '12px 0',
};

/** The page frame: centred column with 16px gutters. */
export function PageBox({ children }: { children: ReactNode }) {
  return <div style={page}>{children}</div>;
}

export function Heading({ children }: { children: ReactNode }) {
  return <h1 style={{ fontSize: 22, margin: '8px 0' }}>{children}</h1>;
}

export function InfoCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={card}>
      <h2 style={{ fontSize: 18, marginTop: 0 }}>{title}</h2>
      {children}
    </section>
  );
}

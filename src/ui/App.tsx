import { useCallback, useEffect, useRef, useState } from 'react';
import { WheelNav } from 'rad-navi';
import { readLocation, writeLocation } from '../io/location.ts';
import { restorableNode } from '../logic/location.ts';
import { NODE_IDS, PAGES, WHEEL_TEXTS, buildTree } from '../nav/tree.ts';
import { FamilyProvider, useFamily, type FamilyProviderProps } from './FamilyProvider.tsx';
import { DevicePicker, Onboarding } from './Onboarding.tsx';
import { Heading, PageBox } from './parts.tsx';
import { pageFor } from './pages.tsx';

const tree = buildTree();

// Pages without a row in the registry show the wheel's placeholder.
function Wheel() {
  // Where the app was, read once at start: a restart within a few hours opens on that page.
  const [startNode] = useState(() => restorableNode(readLocation(), Date.now(), NODE_IDS));
  const current = useRef<string | null>(startNode ?? null);

  const onOpenChange = useCallback((node: string | null) => {
    current.current = node;
    writeLocation(node, Date.now());
  }, []);

  // Refresh the time when the app goes to the background, so "a few hours" counts from leaving.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') writeLocation(current.current, Date.now());
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  return (
    <WheelNav
      tree={tree}
      pages={PAGES}
      pageFor={pageFor}
      startArea="today"
      {...(startNode ? { startNode } : {})}
      onOpenChange={onOpenChange}
      texts={WHEEL_TEXTS}
    />
  );
}

const framed = { background: 'Canvas', color: 'CanvasText', colorScheme: 'light dark' } as const;

/** What the family state allows: loading, set-up, identity choice, or the wheel. */
function Shell() {
  const { ready, error, data, me, dismissError } = useFamily();
  if (!ready) {
    return (
      <div style={{ ...framed, minHeight: '100dvh' }}>
        <PageBox>
          <Heading>{error ? 'Daten nicht geladen' : 'Lade …'}</Heading>
          {error ? <p role="alert">{error}</p> : null}
        </PageBox>
      </div>
    );
  }
  const body =
    data.persons.length === 0 ? <Onboarding /> : me === null ? <DevicePicker /> : <Wheel />;
  return (
    <>
      {error ? (
        <div role="alert" style={{ ...framed, padding: 12, borderBottom: '2px solid' }}>
          {error}{' '}
          <button type="button" style={{ minHeight: 44 }} onClick={dismissError}>
            Gelesen
          </button>
        </div>
      ) : null}
      {body}
    </>
  );
}

export function App({ family }: { family?: Omit<FamilyProviderProps, 'children'> }) {
  return (
    <FamilyProvider {...family}>
      <Shell />
    </FamilyProvider>
  );
}

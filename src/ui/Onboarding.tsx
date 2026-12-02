// First start (no persons yet) and "Wer bist du auf diesem Gerät?" (data without an identity).
// Shown INSTEAD of the wheel. Rendering and dispatching only: the rules live in the actions.
import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { newId } from '../io/ids.ts';
import { ROLE_LABELS } from '../logic/labels.ts';
import { useFamily } from './FamilyProvider.tsx';
import { DEFAULT_DEVICE_NAME, claimPerson, startFamily } from './flows.ts';
import { Heading, PageBox } from './parts.tsx';

// System colours: readable in light and dark mode without a sheet behind.
const screen: CSSProperties = {
  minHeight: '100dvh',
  boxSizing: 'border-box',
  background: 'Canvas',
  color: 'CanvasText',
  colorScheme: 'light dark',
};
const field: CSSProperties = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  minHeight: 44,
  padding: '8px 12px',
  margin: '4px 0 16px',
  font: 'inherit',
  fontSize: 16,
  background: 'Field',
  color: 'FieldText',
  border: '1px solid #8888',
  borderRadius: 8,
};
const button: CSSProperties = {
  display: 'block',
  width: '100%',
  minHeight: 44,
  padding: '8px 16px',
  margin: '8px 0',
  font: 'inherit',
  fontSize: 16,
  fontWeight: 600,
  background: 'ButtonFace',
  color: 'ButtonText',
  border: '1px solid #888',
  borderRadius: 8,
};
const hint: CSSProperties = { opacity: 0.75, fontSize: 14, margin: '4px 0 16px' };

function Screen({ children }: { children: ReactNode }) {
  return (
    <div style={screen}>
      <PageBox>{children}</PageBox>
    </div>
  );
}

function Problem({ text }: { text: string | null }) {
  return text ? (
    <p
      role="alert"
      style={{
        color: 'inherit',
        fontWeight: 600,
        border: '1px solid',
        padding: 12,
        borderRadius: 8,
      }}
    >
      {text}
    </p>
  ) : null;
}

/** No persons yet: create the family and this device. */
export function Onboarding() {
  const family = useFamily();
  const [familyName, setFamilyName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [deviceName, setDeviceName] = useState(DEFAULT_DEVICE_NAME);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = startFamily(family, { familyName, ownerName, deviceName }, newId);
    setProblem(result.ok ? null : result.error);
  };

  return (
    <Screen>
      <Heading>Familie anlegen</Heading>
      <form onSubmit={submit}>
        <label>
          Name der Familie
          <input style={field} value={familyName} onChange={(e) => setFamilyName(e.target.value)} />
        </label>
        <label>
          Dein Name
          <input style={field} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
        </label>
        <label>
          Name dieses Geräts
          <input style={field} value={deviceName} onChange={(e) => setDeviceName(e.target.value)} />
        </label>
        <Problem text={problem} />
        <button type="submit" style={button}>
          Familie anlegen
        </button>
      </form>
      <button
        type="button"
        style={{ ...button, opacity: 0.6 }}
        disabled
        aria-describedby="join-hint"
      >
        Ich habe schon eine Familie
      </button>
      <p id="join-hint" style={hint}>
        Das Beitreten über Einladung kommt später.
      </p>
    </Screen>
  );
}

/** Persons exist but this device has no identity (e.g. data restored): who are you? */
export function DevicePicker() {
  const family = useFamily();
  const [deviceName, setDeviceName] = useState(DEFAULT_DEVICE_NAME);
  const [problem, setProblem] = useState<string | null>(null);
  const candidates = family.data.persons.filter((p) => p.role === 'adult' || p.role === 'child');

  return (
    <Screen>
      <Heading>Wer bist du auf diesem Gerät?</Heading>
      <label>
        Name dieses Geräts
        <input style={field} value={deviceName} onChange={(e) => setDeviceName(e.target.value)} />
      </label>
      <Problem text={problem} />
      {candidates.map((p) => (
        <button
          key={p.id}
          type="button"
          style={button}
          onClick={() => {
            const result = claimPerson(family, p.id, deviceName, newId);
            setProblem(result.ok ? null : result.error);
          }}
        >
          {`${p.name} (${ROLE_LABELS[p.role]})`}
        </button>
      ))}
    </Screen>
  );
}

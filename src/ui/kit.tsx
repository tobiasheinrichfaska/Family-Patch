// Small reusable form and layout pieces for the pages. Mobile first: 16px font in inputs (no iOS
// zoom), tap targets of at least 44px, visible focus (outlines are never removed). Colours are the
// system ones, so the pieces read well on the wheel's light sheet and, if used elsewhere, in dark mode.
import {
  useId,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';

const TAP = 44;
const BORDER = '1px solid #767676';

const control: CSSProperties = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  minHeight: TAP,
  padding: '8px 12px',
  font: 'inherit',
  fontSize: 16,
  background: 'Field',
  color: 'FieldText',
  border: BORDER,
  borderRadius: 8,
};

// ---------- buttons ----------
export type ButtonVariant = 'primary' | 'secondary' | 'danger';

const VARIANTS: Record<ButtonVariant, CSSProperties> = {
  primary: { background: '#1b4fd1', color: '#fff', border: '1px solid #1b4fd1' },
  secondary: { background: 'ButtonFace', color: 'ButtonText', border: BORDER },
  danger: { background: '#fff', color: '#b3261e', border: '1px solid #b3261e' },
};

export function Button({
  variant = 'secondary',
  type = 'button',
  style,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      type={type}
      style={{
        minHeight: TAP,
        padding: '8px 16px',
        font: 'inherit',
        fontSize: 16,
        fontWeight: 600,
        borderRadius: 8,
        cursor: rest.disabled ? 'not-allowed' : 'pointer',
        opacity: rest.disabled ? 0.6 : 1,
        ...VARIANTS[variant],
        ...style,
      }}
      {...rest}
    />
  );
}

/** Buttons side by side, wrapping on narrow screens. */
export function ButtonRow({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '8px 0' }}>{children}</div>
  );
}

// ---------- form fields ----------
/** A label bound to its control through htmlFor/id; `children` receives the id. */
export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string | undefined;
  children: (props: { id: string; 'aria-describedby'?: string }) => ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div style={{ margin: '0 0 16px' }}>
      <label htmlFor={id} style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
        {label}
      </label>
      {children({ id, ...(hint ? { 'aria-describedby': hintId } : {}) })}
      {hint ? (
        <p id={hintId} style={{ fontSize: 14, margin: '4px 0 0', opacity: 0.8 }}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type TextProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'id'> & {
  label: string;
  hint?: string | undefined;
  value: string;
  onChange(value: string): void;
};

export function TextInput({ label, hint, value, onChange, style, ...rest }: TextProps) {
  return (
    <Field label={label} {...(hint ? { hint } : {})}>
      {(p) => (
        <input
          {...p}
          {...rest}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{ ...control, ...style }}
        />
      )}
    </Field>
  );
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value' | 'id'> & {
  label: string;
  hint?: string | undefined;
  value: string;
  onChange(value: string): void;
  options: { value: string; label: string }[];
  /** Adds an empty first choice with this text (use with `required`). */
  placeholder?: string;
};

export function Select({
  label,
  hint,
  value,
  onChange,
  options,
  placeholder,
  style,
  ...rest
}: SelectProps) {
  return (
    <Field label={label} {...(hint ? { hint } : {})}>
      {(p) => (
        <select
          {...p}
          {...rest}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{ ...control, ...style }}
        >
          {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange(checked: boolean): void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div style={{ display: 'flex', alignItems: 'center', minHeight: TAP, gap: 12 }}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        style={{ width: 24, height: 24, flex: 'none' }}
      />
      <label htmlFor={id} style={{ flex: 1 }}>
        {label}
      </label>
    </div>
  );
}

/** A toggle button (weekday, cycle week): pressed state is announced, not only coloured. */
export function Chip({
  label,
  pressed,
  onToggle,
  title,
}: {
  label: string;
  pressed: boolean;
  onToggle(): void;
  title?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={title}
      onClick={onToggle}
      style={{
        minWidth: TAP,
        minHeight: TAP,
        padding: '4px 12px',
        font: 'inherit',
        fontSize: 16,
        fontWeight: pressed ? 700 : 400,
        borderRadius: 22,
        background: pressed ? '#1b4fd1' : 'ButtonFace',
        color: pressed ? '#fff' : 'ButtonText',
        border: pressed ? '1px solid #1b4fd1' : BORDER,
      }}
    >
      {pressed ? <span aria-hidden="true">✓ </span> : null}
      {label}
    </button>
  );
}

export function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '4px 0 16px' }}
    >
      {children}
    </div>
  );
}

// ---------- layout and messages ----------
export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: CSSProperties | undefined;
}) {
  return (
    <section
      style={{
        border: '1px solid #8886',
        borderRadius: 8,
        padding: 16,
        margin: '12px 0',
        ...style,
      }}
    >
      {children}
    </section>
  );
}

export function SectionHeading({ children }: { children: ReactNode }) {
  return <h2 style={{ fontSize: 18, margin: '20px 0 8px' }}>{children}</h2>;
}

/** A refusal or problem in place, announced to screen readers. Renders nothing for an empty text. */
export function ErrorText({ children }: { children: string | null | undefined }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      style={{
        color: '#b3261e',
        fontWeight: 600,
        border: '1px solid #b3261e',
        borderRadius: 8,
        padding: '8px 12px',
        margin: '8px 0',
      }}
    >
      {children}
    </p>
  );
}

/** A quiet explanation line. */
export function Note({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <p id={id} style={{ fontSize: 14, margin: '4px 0', opacity: 0.85 }}>
      {children}
    </p>
  );
}

/** Asks again inside the page (never window.confirm). */
export function ConfirmPanel({
  text,
  confirmLabel,
  cancelLabel = 'Abbrechen',
  onConfirm,
  onCancel,
}: {
  text: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm(): void;
  onCancel(): void;
}) {
  return (
    <div
      role="alertdialog"
      aria-label={text}
      style={{ border: '2px solid #b3261e', borderRadius: 8, padding: 12, margin: '8px 0' }}
    >
      <p style={{ margin: '0 0 8px', fontWeight: 600 }}>{text}</p>
      <ButtonRow>
        <Button variant="danger" onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button onClick={onCancel}>{cancelLabel}</Button>
      </ButtonRow>
    </div>
  );
}

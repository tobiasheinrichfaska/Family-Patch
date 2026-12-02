// Editor for a presence rule: weekday chips, n-week cycle, holiday ranges. It only edits the
// RuleForm data (src/logic/views/ruleForm.ts); the actions validate and refuse in German.
import {
  MAX_CYCLE_CHIPS,
  RULE_TYPE_OPTIONS,
  WEEKDAY_CHIPS,
  cycleChipCount,
  emptyRuleForm,
  handoverDay,
  toggleNumber,
  withCycleLength,
  type RuleForm,
  type RuleFormType,
} from '../../logic/views/ruleForm.ts';
import { Button, Chip, ChipRow, Note, Select, TextInput } from '../kit.tsx';

export function RuleEditor({ form, onChange }: { form: RuleForm; onChange(form: RuleForm): void }) {
  const weeks = cycleChipCount(form.lengthWeeks);
  const handover = handoverDay(form.anchor);

  return (
    <div>
      <Select
        label="Art der Regel"
        value={form.type}
        onChange={(v) => onChange({ ...emptyRuleForm(v as RuleFormType) })}
        options={RULE_TYPE_OPTIONS}
      />

      {form.type === 'weekdays' ? (
        <ChipRow label="Wochentage">
          {WEEKDAY_CHIPS.map((c) => (
            <Chip
              key={c.day}
              label={c.label}
              pressed={form.days.includes(c.day)}
              onToggle={() => onChange({ ...form, days: toggleNumber(form.days, c.day) })}
            />
          ))}
        </ChipRow>
      ) : null}

      {form.type === 'cycle' ? (
        <>
          <TextInput
            label="Anker (erster Tag von Woche 1)"
            type="date"
            value={form.anchor}
            onChange={(anchor) => onChange({ ...form, anchor })}
            hint="Der Anker ist der erste Tag von Woche 1 — sein Wochentag ist der Übergabetag."
          />
          {handover ? <Note>Übergabetag: {handover}</Note> : null}
          <TextInput
            label="Länge in Wochen"
            type="number"
            inputMode="numeric"
            min={2}
            max={MAX_CYCLE_CHIPS}
            value={form.lengthWeeks}
            onChange={(v) => onChange(withCycleLength(form, v))}
          />
          {weeks > 0 ? (
            <>
              <Note>Wähle die Wochen, in denen die Person in diesem Haushalt ist.</Note>
              <ChipRow label="Anwesend in Woche">
                {Array.from({ length: weeks }, (_, w) => (
                  <Chip
                    key={w}
                    label={`Woche ${w + 1}`}
                    pressed={form.presentWeeks.includes(w)}
                    onToggle={() =>
                      onChange({ ...form, presentWeeks: toggleNumber(form.presentWeeks, w) })
                    }
                  />
                ))}
              </ChipRow>
            </>
          ) : null}
        </>
      ) : null}

      {form.type === 'holidays' ? (
        <>
          {form.ranges.map((r, i) => (
            <div
              key={i}
              style={{ borderLeft: '3px solid #8886', paddingLeft: 12, marginBottom: 12 }}
            >
              <TextInput
                label={`Ferien ${i + 1} von`}
                type="date"
                value={r.from}
                onChange={(from) =>
                  onChange({
                    ...form,
                    ranges: form.ranges.map((x, k) => (k === i ? { ...x, from } : x)),
                  })
                }
              />
              <TextInput
                label={`Ferien ${i + 1} bis`}
                type="date"
                value={r.to}
                onChange={(to) =>
                  onChange({
                    ...form,
                    ranges: form.ranges.map((x, k) => (k === i ? { ...x, to } : x)),
                  })
                }
              />
              <Button
                aria-label={`Ferien ${i + 1} entfernen`}
                onClick={() => onChange({ ...form, ranges: form.ranges.filter((_, k) => k !== i) })}
              >
                Entfernen
              </Button>
            </div>
          ))}
          <Button
            onClick={() => onChange({ ...form, ranges: [...form.ranges, { from: '', to: '' }] })}
          >
            Zeitraum hinzufügen
          </Button>
        </>
      ) : null}
    </div>
  );
}

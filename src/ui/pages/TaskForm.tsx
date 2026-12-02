// "Neue Aufgabe". The choices and the form -> action conversion are data in views/taskForm.ts.
import { useState, type FormEvent } from 'react';
import { newId } from '../../io/ids.ts';
import { addTask } from '../../logic/actions/tasks.ts';
import type { TaskType } from '../../logic/model.ts';
import {
  assigneeOptions,
  emptyTaskForm,
  newTaskFrom,
  reviewOptions,
  TASK_TYPE_OPTIONS,
  withType,
} from '../../logic/views/taskForm.ts';
import { useFamily } from '../FamilyProvider.tsx';
import { Button, ButtonRow, Card, Checkbox, ErrorText, Select, TextInput } from '../kit.tsx';
import { useRun } from '../useRun.ts';

export function NewTask({ meId }: { meId: string }) {
  const { data } = useFamily();
  const { problem, run, clear } = useRun();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyTaskForm());
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  if (!open) {
    return (
      <ButtonRow>
        <Button variant="primary" onClick={() => setOpen(true)}>
          Neue Aufgabe
        </Button>
      </ButtonRow>
    );
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (run((d) => addTask(d, newTaskFrom(form, newId(), meId), meId))) {
      setForm(emptyTaskForm());
      setOpen(false);
    }
  };

  return (
    <Card>
      <form onSubmit={submit} aria-label="Neue Aufgabe">
        <TextInput
          label="Titel"
          value={form.title}
          onChange={(title) => set({ title })}
          autoComplete="off"
          required
        />
        <TextInput
          label="Beschreibung (optional)"
          value={form.description}
          onChange={(description) => set({ description })}
          autoComplete="off"
        />
        <Select
          label="Art"
          value={form.type}
          onChange={(v) => setForm((f) => withType(f, v as TaskType))}
          options={TASK_TYPE_OPTIONS}
        />
        {form.type === 'window' ? (
          <>
            <TextInput
              label="Zeitfenster von"
              type="datetime-local"
              required
              value={form.from}
              onChange={(from) => set({ from })}
            />
            <TextInput
              label="Zeitfenster bis"
              type="datetime-local"
              required
              value={form.to}
              onChange={(to) => set({ to })}
            />
          </>
        ) : (
          <TextInput
            label="Frist (optional)"
            type="datetime-local"
            value={form.due}
            onChange={(due) => set({ due })}
          />
        )}
        <Checkbox
          label="Pflicht (überfällige Pflichtaufgaben fallen auf)"
          checked={form.mandatory}
          onChange={(mandatory) => set({ mandatory })}
        />
        <Select
          label="Wer macht es?"
          value={form.assignee}
          onChange={(assignee) => set({ assignee })}
          options={assigneeOptions(data)}
        />
        <Select
          label="Haushalt (optional)"
          value={form.householdId}
          onChange={(householdId) => set({ householdId })}
          placeholder="— keiner —"
          options={data.households.map((h) => ({ value: h.id, label: h.name }))}
        />
        <Select
          label="Prüfung"
          value={form.review}
          onChange={(review) => set({ review })}
          options={reviewOptions(data, meId)}
        />
        <ErrorText>{problem}</ErrorText>
        <ButtonRow>
          <Button type="submit" variant="primary">
            Aufgabe anlegen
          </Button>
          <Button
            onClick={() => {
              clear();
              setOpen(false);
            }}
          >
            Abbrechen
          </Button>
        </ButtonRow>
      </form>
    </Card>
  );
}

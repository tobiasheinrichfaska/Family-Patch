// One task with the buttons its status and the person allow (the view model decided which).
import { useState, type FormEvent } from 'react';
import {
  approveTask,
  claimTask,
  rejectTask,
  releaseTask,
  removeTask,
  reportTask,
} from '../../logic/actions/tasks.ts';
import type { TaskRow } from '../../logic/views/tasksView.ts';
import { Button, ButtonRow, Card, ConfirmPanel, ErrorText, Note, TextInput } from '../kit.tsx';
import { useRun } from '../useRun.ts';

export function TaskCard({ row, meId }: { row: TaskRow; meId: string }) {
  const { problem, run, clear } = useRun();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [removing, setRemoving] = useState(false);
  const title = row.title;

  const reject = (e: FormEvent) => {
    e.preventDefault();
    if (run((d) => rejectTask(d, row.id, meId, reason))) {
      setRejecting(false);
      setReason('');
    }
  };

  return (
    <Card style={row.overdue ? { border: '2px solid #b3261e' } : undefined}>
      <h3 style={{ fontSize: 18, margin: '0 0 4px' }}>{title}</h3>
      <p style={{ margin: '4px 0', fontWeight: 600 }}>
        {row.statusLabel}
        {row.overdue ? ' · Überfällig' : ''}
        {row.mandatory ? ' · Pflicht' : ''}
      </p>
      {row.description ? <p style={{ margin: '4px 0' }}>{row.description}</p> : null}
      <Note>
        {row.forText}
        {row.assigneeName ? ` · bei ${row.assigneeName}` : ''}
      </Note>
      {row.whenText ? <Note>{row.whenText}</Note> : null}
      {row.householdName ? <Note>{row.householdName}</Note> : null}
      <Note>
        {row.reviewText} · angelegt von {row.creatorName}
      </Note>
      {row.rejection ? (
        <p role="note" style={{ margin: '4px 0', fontWeight: 600 }}>
          Zurückgegeben von {row.rejection.byName}: {row.rejection.reason}
        </p>
      ) : null}

      {rejecting ? (
        <form onSubmit={reject} aria-label={`${title} ablehnen`}>
          <TextInput label="Begründung" value={reason} onChange={setReason} autoComplete="off" />
          <ErrorText>{problem}</ErrorText>
          <ButtonRow>
            <Button type="submit" variant="danger">
              Ablehnen
            </Button>
            <Button
              onClick={() => {
                clear();
                setRejecting(false);
              }}
            >
              Abbrechen
            </Button>
          </ButtonRow>
        </form>
      ) : removing ? (
        <ConfirmPanel
          text={`„${title}“ löschen?`}
          confirmLabel="Löschen"
          onConfirm={() => run((d) => removeTask(d, row.id, meId))}
          onCancel={() => setRemoving(false)}
        />
      ) : (
        <ButtonRow>
          {row.canClaim ? (
            <Button
              variant="primary"
              aria-label={`${title} übernehmen`}
              onClick={() => run((d) => claimTask(d, row.id, meId))}
            >
              Übernehmen
            </Button>
          ) : null}
          {row.canReport ? (
            <Button
              variant="primary"
              aria-label={`${title} erledigt melden`}
              onClick={() => run((d) => reportTask(d, row.id, meId))}
            >
              Erledigt melden
            </Button>
          ) : null}
          {row.canRelease ? (
            <Button
              aria-label={`${title} zurückgeben`}
              onClick={() => run((d) => releaseTask(d, row.id, meId))}
            >
              Zurückgeben
            </Button>
          ) : null}
          {row.canReview ? (
            <>
              <Button
                variant="primary"
                aria-label={`${title} bestätigen`}
                onClick={() => run((d) => approveTask(d, row.id, meId))}
              >
                Bestätigen
              </Button>
              <Button
                variant="danger"
                aria-label={`${title} ablehnen`}
                onClick={() => setRejecting(true)}
              >
                Ablehnen
              </Button>
            </>
          ) : null}
          {row.canRemove ? (
            <Button
              variant="danger"
              aria-label={`${title} löschen`}
              onClick={() => setRemoving(true)}
            >
              Löschen
            </Button>
          ) : null}
        </ButtonRow>
      )}
      {!rejecting ? <ErrorText>{problem}</ErrorText> : null}
    </Card>
  );
}

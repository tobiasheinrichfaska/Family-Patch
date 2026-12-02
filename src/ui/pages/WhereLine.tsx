import type { WhereView } from '../../logic/views/where.ts';

/** "Bei Mama", plus the plan/conflict notes the view model decided. */
export function WhereLine({ where }: { where: WhereView }) {
  return (
    <>
      <strong>{where.label}</strong>
      {where.status === 'conflict' ? (
        <span style={{ fontWeight: 700 }}> · Konflikt: Die Regeln widersprechen sich</span>
      ) : null}
      {where.deviatesFromPlan ? <span> · weicht vom Plan ab</span> : null}
    </>
  );
}

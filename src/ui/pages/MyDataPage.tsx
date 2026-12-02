import { LockSettings } from 'local-vault';
import { vault } from '../../vault.ts';
import { Heading, InfoCard, PageBox } from '../parts.tsx';

export function MyDataPage() {
  return (
    <PageBox>
      <Heading>Meine Daten</Heading>
      <InfoCard title="Schutz auf diesem Gerät">
        <p>
          Deine Daten liegen nur verschlüsselt auf diesem Gerät. Mit der App-Sperre fragt die App
          beim Öffnen nach einem Passwort.
        </p>
        <p>
          Wenn du das Passwort vergisst, sind die Daten auf diesem Gerät verloren. Sie müssten
          später vom Abgleich mit anderen Geräten wieder geholt werden.
        </p>
      </InfoCard>
      <LockSettings vault={vault} />
    </PageBox>
  );
}

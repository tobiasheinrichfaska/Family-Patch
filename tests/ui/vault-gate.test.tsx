import { renderToString } from 'react-dom/server';
import { LockSettings, VaultGate } from 'local-vault';
import { vault } from '../../src/vault.ts';

describe("the app's vault gate (German texts)", () => {
  it('shows only the German opening message and title, never the app', () => {
    const html = renderToString(
      <VaultGate vault={vault}>
        <p>GEHEIM-INHALT</p>
      </VaultGate>,
    );
    expect(html).toContain('Öffne die Daten');
    expect(html).toContain('Family-Patch');
    expect(html).not.toContain('GEHEIM-INHALT');
  });

  it('LockSettings offers to turn the lock on while it is off', () => {
    const html = renderToString(<LockSettings vault={vault} />);
    expect(html).toContain('Sperre einschalten');
    expect(html).not.toContain('Jetzt sperren');
  });
});

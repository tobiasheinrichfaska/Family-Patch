// The app's vault (E4): the encrypted local storage from the `local-vault` package, configured with
// this app's name prefix, its one slot and its German texts.
import { createVault, type VaultTexts } from 'local-vault';

/** Every browser store of this app starts with this prefix (see tests/build/storage-names.test.ts). */
export const STORE_PREFIX = 'fp';

/** The slots that hold app data; stored as `fp-<slot>` (so `data` is `fp-data`). */
export const SLOTS = { data: 'data', me: 'me' } as const;

export const VAULT_TEXTS: VaultTexts = {
  title: 'Family-Patch',

  opening: 'Öffne die Daten …',
  lockedTitle: 'Gesperrt',
  passwordLabel: 'Passwort',
  unlockButton: 'Entsperren',
  unlocking: 'Öffne …',
  wrongPassword: 'Falsches Passwort.',
  forgottenHint:
    'Passwort vergessen: Ohne es sind die Daten dieses Geräts nicht zu öffnen. „Neu beginnen“ ' +
    'verwirft sie und richtet das Gerät neu ein. Was nur auf diesem Gerät war, ist verloren.',
  startAnewButton: 'Neu beginnen',
  startAnewConfirmLocked: 'Alle Daten dieses Geräts verwerfen und das Gerät neu einrichten?',
  errorTitle: 'Daten nicht geöffnet',
  errorHint:
    'Die Daten bleiben, wie sie sind. Erst wenn sie verloren gegeben sind: „Neu beginnen“ ' +
    'verwirft sie und richtet das Gerät neu ein.',
  startAnewConfirmError:
    'Die Daten dieses Geräts endgültig verwerfen und das Gerät neu einrichten?',
  dismissErrors: 'Gelesen',

  lockTitle: 'App-Sperre',
  lockOnInfo: (minutes) =>
    `Die Sperre ist an: Die App fragt beim Start und nach ${minutes} Minuten im Hintergrund nach dem Passwort.`,
  lockOffInfo:
    'Die Sperre ist aus: Die Daten sind auf diesem Gerät verschlüsselt, die App öffnet aber ohne Passwort.',
  currentPassword: 'Bisheriges Passwort',
  newPassword: 'Neues Passwort',
  repeatPassword: 'Passwort wiederholen',
  turnOnButton: 'Sperre einschalten',
  changePasswordButton: 'Passwort ändern',
  turnOffButton: 'Sperre ausschalten',
  lockNowButton: 'Jetzt sperren',
  busy: 'Einen Moment …',
  lockTurnedOn: 'Die Sperre ist eingeschaltet.',
  passwordChanged: 'Das Passwort wurde geändert.',
  lockTurnedOff: 'Die Sperre ist ausgeschaltet.',

  notStarted: 'Tresor nicht gestartet.',
  notOpen: 'Die Daten sind noch nicht geöffnet.',
  slotUnreadable: 'Die gespeicherten Daten ließen sich nicht öffnen.',
  notSavedUnreadable: 'Nicht gespeichert: die bisherigen Daten ließen sich nicht öffnen.',
  notSaved: (reason) => `Nicht gespeichert: ${reason}`,
  dataUnreadable:
    'Die gespeicherten Daten lassen sich mit dem Schlüssel dieses Geräts nicht öffnen (Schlüssel ' +
    'fehlt oder Daten beschädigt). Nichts wurde überschrieben.',
  keyDamaged: 'Der Schlüssel der Daten ist beschädigt.',
  keyMismatch: 'Der Schlüssel der Daten passt nicht zu diesem Gerät.',
  storageUnreachable: (reason) => `Speicher nicht erreichbar: ${reason}`,
  wrongCurrentPassword: 'Das bisherige Passwort stimmt nicht.',
  passwordTooShort: (min) =>
    `Mindestens ${min} Zeichen – ein längeres Passwort schützt besser als eine kurze PIN.`,
  passwordsDiffer: 'Die beiden Eingaben sind verschieden.',
  indexedDbUnavailable: 'IndexedDB nicht verfügbar',
  vaultUnreachable: 'Tresor nicht erreichbar',
  vaultNotStored: 'Tresor: nicht gespeichert',
};

export const vault = createVault({
  prefix: STORE_PREFIX,
  slots: Object.values(SLOTS),
  texts: VAULT_TEXTS,
});

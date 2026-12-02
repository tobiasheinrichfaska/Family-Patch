// The data model. Plain data only: no UI, no I/O, no clock. Domain words are English in code,
// product text (labels) lives in the UI layer. docs/data-model.html is generated from this file.
import type { Day, Moment } from './time.ts';

export type Id = string;

// ---------- group, persons, devices ----------
export type Role = 'adult' | 'child' | 'guest';

export interface Group {
  id: Id;
  name: string;
}

export interface Person {
  id: Id;
  name: string;
  role: Role;
  /** Persons who enter data for this one (children without a device). */
  managedBy: Id[];
  /** Overrides the derived relation label, e.g. 'Bonus-Papa'. */
  displayLabels?: Record<Id, string>;
}

export interface Device {
  id: Id;
  personId: Id;
  name: string;
  /** Moment of last use; feeds the reminder rule "last used device". */
  lastActiveAt?: Moment;
}

// ---------- relations (only base edges are stored; the rest is derived) ----------
export type RelationKind = 'parent_of' | 'partner';

export interface Relation {
  id: Id;
  kind: RelationKind;
  /** parent_of: the parent. partner: either partner (symmetric). */
  from: Id;
  /** parent_of: the child. */
  to: Id;
  /** parent_of only: may manage the child and enter presence for them. */
  custodial?: boolean;
  validFrom?: Day;
  validTo?: Day;
}

// ---------- households and presence ----------
export interface Household {
  id: Id;
  name: string;
}

export type MembershipKind = 'primary' | 'regular' | 'occasional';

export interface DateRange {
  from: Day;
  to: Day;
}

export type PresenceRule =
  /** Present on these ISO weekdays (1 = Monday). */
  | { type: 'weekdays'; days: number[] }
  /** n-week cycle. The anchor is the first day of cycle week 0; its weekday is the handover day. */
  | { type: 'cycle'; anchor: Day; lengthWeeks: number; presentWeeks: number[] }
  /** Present in these ranges (school holidays). */
  | { type: 'holidays'; ranges: DateRange[] };

export interface Membership {
  id: Id;
  personId: Id;
  householdId: Id;
  kind: MembershipKind;
  /** Only used by 'regular'. */
  rule?: PresenceRule;
  validFrom?: Day;
  validTo?: Day;
}

/** "Anmeldung": overrides the rules for a range. householdId null = away. */
export interface PresenceException {
  id: Id;
  personId: Id;
  householdId: Id | null;
  from: Day;
  to: Day;
  note?: string;
  enteredBy: Id;
  /** Logical creation order; the later exception wins when two overlap. */
  createdAt: number;
  revoked?: boolean;
}

export interface PresenceData {
  memberships: Membership[];
  exceptions: PresenceException[];
}

// ---------- tasks ----------
export type TaskType = 'once' | 'recurring' | 'window' | 'rotation';
export type TaskStatus = 'open' | 'taken' | 'reported' | 'verified';

export type Assignment =
  { mode: 'assigned'; personId: Id } | { mode: 'open' } | { mode: 'group'; personIds: Id[] };

export type Review =
  { mode: 'none' } | { mode: 'creator' } | { mode: 'person'; personId: Id } | { mode: 'any_adult' };

export type Recurrence =
  { type: 'weekdays'; days: number[] } | { type: 'every_days'; anchor: Day; n: number };

export type ReminderTime = { type: 'at'; at: Moment } | { type: 'before_due'; minutes: number };

export type DeviceTarget = 'all' | 'this' | 'last_used' | 'staggered';

export interface Reminder {
  personId: Id;
  time: ReminderTime;
  target: DeviceTarget;
  /** Only for target 'this': the device. */
  deviceId?: Id;
  /** Only for 'staggered': minutes until the next device is tried. */
  staggerMinutes?: number;
}

export interface Task {
  id: Id;
  title: string;
  description?: string;
  type: TaskType;
  creatorId: Id;
  householdId?: Id;
  due?: Moment;
  window?: { from: Moment; to: Moment };
  mandatory: boolean;
  assignment: Assignment;
  /** The person who took it or to whom it is assigned. */
  assigneeId?: Id;
  status: TaskStatus;
  review: Review;
  recurrence?: Recurrence;
  /** Rotation order for type 'rotation'. */
  rotation?: Id[];
  rejection?: { reason: string; by: Id };
  reminders: Reminder[];
}

// ---------- shopping ----------
export interface ShoppingGroup {
  id: Id;
  name: string;
  kind: 'category' | 'store';
}

export interface ShoppingItem {
  id: Id;
  householdId: Id;
  text: string;
  quantity?: string;
  groupId?: Id;
  addedBy: Id;
  addedAt: Moment;
  checkedBy?: Id;
  checkedAt?: Moment;
  /** "Ich gehe einkaufen": who is getting it. */
  claimedBy?: Id;
}

// ---------- meals ----------
export interface Meal {
  id: Id;
  householdId: Id;
  day: Day;
  slot: string;
  /** Overrides the slot's default time, 'HH:MM'. */
  time?: string;
  dish?: string;
  cookId?: Id;
  /** Defaults to 24 h before the meal; kept as minutes so a household can change it. */
  deadlineMinutesBefore?: number;
}

export type SignupAnswer = 'yes' | 'no' | 'maybe';
export type LateState = 'requested' | 'approved' | 'declined';

export interface Signup {
  mealId: Id;
  personId: Id;
  answer: SignupAnswer;
  guests: number;
  /** Set when the answer came after the deadline and adds a participant. */
  late?: LateState;
}

// ---------- persisted root ----------
export interface FamilyData {
  group: Group;
  persons: Person[];
  devices: Device[];
  relations: Relation[];
  households: Household[];
  presence: PresenceData;
  tasks: Task[];
  shoppingGroups: ShoppingGroup[];
  shoppingItems: ShoppingItem[];
  meals: Meal[];
  signups: Signup[];
}

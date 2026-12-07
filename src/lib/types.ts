export type TrackerId = "gym" | "sport" | "sleep" | "work" | "finance" | "savings" | "invest";

export interface GymLog { id: string; date: string; kind: string; minutes: number; note?: string }
export interface SportLog { id: string; date: string; sport: string; minutes: number; km?: number }
export interface SleepLog { id: string; date: string; hours: number }
export interface WorkLog { id: string; date: string; hours: number; note?: string }
export interface MoneyTx { id: string; date: string; type: "income" | "expense"; amount: number; category: string; note?: string }
/** Positive = moved into savings, negative = taken out. */
export interface SavingsTx { id: string; date: string; amount: number; note?: string }
/**
 * "move": money moved from cash into investments (positive) or back out (negative).
 * "result": the investments rose (positive) or fell (negative) in value; cash is not touched.
 */
export interface InvestTx { id: string; date: string; amount: number; type: "move" | "result"; note?: string }

export interface Logs {
  gym: GymLog[];
  sport: SportLog[];
  sleep: SleepLog[];
  work: WorkLog[];
  finance: MoneyTx[];
  savings: SavingsTx[];
  invest: InvestTx[];
}

export interface GroceryItem {
  id: string;
  name: string;
  qty?: string;
  /** true = still to buy (sits on top). false = got it / in stock. */
  needed: boolean;
  /** When it last switched sides; newest first within each group. */
  movedAt: number;
  /** Set when the person picked a category; otherwise it is guessed from the name. */
  category?: GroceryCategory;
}

export type GroceryCategory =
  | "fruit" | "veg" | "meat" | "dairy" | "bakery" | "pantry" | "frozen" | "drinks" | "snacks" | "household" | "care" | "other";

export type Language = "auto" | "nl" | "en";

export interface WishItem {
  id: string;
  url: string;
  title: string;
  site: string;
  image?: string;
  price?: number;
  currency: string;
  addedAt: number;
  status: "loading" | "ready" | "failed";
}

export interface Trip {
  id: string;
  country: string; // ISO numeric id from the map data
  from?: string;
  to?: string;
  note?: string;
  cities: string[];
}

export interface Settings {
  gymPerWeek: number;
  sportPerWeek: number;
  sleepHours: number;
  workHoursPerWeek: number;
  openingCash: number;
  openingSavings: number;
  savingsGoal: number;
  openingInvestments: number;
  investGoal: number;
  /** Cash, savings and investments together at which the character is fully kitted out. */
  richTarget: number;
  skin: number;
  hair: number;
  language: Language;
}

export interface LifeData {
  logs: Logs;
  groceries: GroceryItem[];
  /** No longer shown; kept so data saved by earlier versions is not thrown away. */
  wishlist: WishItem[];
  trips: Trip[];
  settings: Settings;
}

export const DEFAULT_SETTINGS: Settings = {
  gymPerWeek: 4,
  sportPerWeek: 2,
  sleepHours: 8,
  workHoursPerWeek: 40,
  openingCash: 0,
  openingSavings: 0,
  savingsGoal: 5000,
  openingInvestments: 0,
  investGoal: 10000,
  richTarget: 10000,
  skin: 1,
  hair: 0,
  language: "auto",
};

export const EMPTY_DATA: LifeData = {
  logs: { gym: [], sport: [], sleep: [], work: [], finance: [], savings: [], invest: [] },
  groceries: [],
  wishlist: [],
  trips: [],
  settings: DEFAULT_SETTINGS,
};

/* Danglets — developed by Enosh Rodrigo (https://github.com/enoshrodrigo) */

export type BuiltInCharacter = 'ninja' | 'cat' | 'robot' | 'monkey' | 'spider';
export type PresetCharacter =
  | 'buddy' | 'pirate' | 'wizard' | 'astronaut' | 'chef' | 'viking' | 'fairy' | 'farmer' | 'rocker' | 'royal' | 'hero' | 'skater';
export type Character = BuiltInCharacter | PresetCharacter | 'random';
export type Behavior = 'hang' | 'walk' | 'stay';
export type Size = 'small' | 'medium' | 'big' | number;
export type Action = 'wave' | 'twirl' | 'bounce' | 'scratch' | 'yawn' | 'look' | 'kick';
export type SoundName =
  | 'thwip' | 'boing' | 'pop' | 'zip' | 'snap' | 'thud' | 'chime' | 'crash' | 'shatter' | 'clink' | 'whirr' | 'powerUp';
/** A sound file: a URL, or a URL with its own volume (0..1+). `false` silences that sound, `null` brings back the built-in one. */
export type SoundSource = string | { src: string; volume?: number } | false | null;

/** A made-up character: parts and colours (#rrggbb). See `Danglets.parts` and `Danglets.colours` for what there is. */
export interface Design {
  skin?: string;
  eyes?: string;
  glasses?: string;
  mark?: string;
  hair?: string;
  hairCol?: string;
  hat?: string;
  hatCol?: string;
  top?: string;
  topCol?: string;
  accent?: string;
  neck?: string;
  bottom?: string;
  bottomCol?: string;
  shoes?: string;
  shoesCol?: string;
  back?: string;
  hand?: string;
  extraCol?: string;
}

/** A picture of your own as the buddy (same origin, or served with CORS). */
export interface PictureOptions {
  src: string;
  /** Up to two googly eyes: x and y as fractions of the picture (0..1 from its top left), r as a fraction of its width. */
  eyes?: Array<{ x: number; y: number; r: number }>;
  /** Remove a plain background (default: only when it looks plain). */
  removeBackground?: boolean;
  /** Turn the right way up while hanging (default true). */
  flip?: boolean;
  /** Cracks like glass when thrown hard (default true). */
  breaks?: boolean;
  lines?: string[];
  hello?: string;
}

export interface BuddyOptions {
  /** A built-in character, a ready-made look, or 'random'. Without one, each buddy gets one the area doesn't have yet. */
  character?: Character;
  /** A made-up character (on top of the `character` look when that is a ready-made one). */
  design?: Design;
  /** Your own picture as the buddy: a URL or options. */
  picture?: string | PictureOptions;
  /** Its name: it introduces itself, and the others call it that. */
  name?: string;
  /** Where it lives: 'screen' (the whole page, the default), a CSS selector or an element. */
  area?: 'screen' | string | Element;
  /** Where its thread hangs from: px from the area's left, '30%', 'left', 'center', 'right' or 'random'. */
  x?: number | string;
  /** Room to keep free at the top (a sticky header) and at the bottom, in px. */
  top?: number;
  bottom?: number;
  /** 'small', 'medium', 'big' or its height in px. Default: medium (small in small areas). */
  size?: Size;
  /** Hang from a thread, walk around (and climb), or stay in one spot. */
  behavior?: Behavior;
  /** A language added with Danglets.addLanguage (default: Danglets.setLanguage, or English). */
  language?: string;
  /** What it says when clicked (a list), or any lines just for this buddy (same shape as a language pack). */
  lines?: string[] | LanguagePack;
  /** Its first words: your own line, or false for none. */
  hello?: string | false;
  /** Says things by itself and joins chats (default true). It always answers when clicked. */
  chatty?: boolean;
  muted?: boolean;
  /** 0..1 (default 0.8). */
  volume?: number;
  /** Sounds of its own, over Danglets.setSound. */
  sounds?: Partial<Record<SoundName, SoundSource>>;
  /** Stacking inside an element area (default 10). The whole-page layer uses Danglets.configure({ zIndex }). */
  zIndex?: number;
  id?: string;
}

export interface ReminderOptions {
  /** What to remind about. */
  text?: string;
  /** Shown before the text (default ⏰; '' for none). */
  icon?: string;
  /** A time of day ('09:30'), a Date, a timestamp or a date string. Leave out (and `in`, `every`) for right now. */
  at?: string | Date | number;
  /** Minutes from now. */
  in?: number;
  /** Every so many minutes. */
  every?: number;
  /** With a time of day: 'once' (default), 'daily', 'weekdays', 'weekends', or days like ['mon', 'wed'] / [1, 3]. */
  repeat?: 'once' | 'daily' | 'weekdays' | 'weekends' | Array<number | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat'>;
  /** The small line under the sign (default: "Click me when you're done ✓"). */
  sub?: string;
  /** Seconds the sign stays up (default 300, at most 600). */
  stay?: number;
  /** Also a browser notification while the page is hidden, if the visitor allowed them (default true). */
  notify?: boolean;
  /** Built-in reminders with their own lines: 'water' and 'break'. */
  kind?: 'custom' | 'water' | 'break';
  /** Called when the visitor clicks the sign. */
  onDone?: (detail: { id: string }, buddy: Buddy) => void;
  id?: string;
}

export interface Reminder {
  readonly id: string;
  /** When it comes next (null once it's done or cancelled). */
  readonly next: Date | null;
  cancel(): void;
}

export type BuddyEvent =
  | 'ready' // dropped in
  | 'poke' // clicked or tapped
  | 'grab' // picked up or pulled on its thread
  | 'throw' // thrown so hard its thread snapped
  | 'bump' // another buddy crashed into it ({ hard })
  | 'say' // says something ({ text })
  | 'remind' // holds up a reminder ({ id, title, sub })
  | 'done' // the reminder was clicked ({ id, title })
  | 'due' // a reminder came due (global: { id, title, text })
  | 'menu' // right-clicked (only listened-for right clicks are taken from the browser)
  | 'hide'
  | 'remove';

export interface Buddy {
  readonly id: string;
  /** Its canvas (covers the whole area; only the buddy itself takes clicks). */
  readonly element: HTMLCanvasElement | null;
  readonly options: BuddyOptions;
  /** What it's doing right now (for tests and tools). */
  readonly state: Record<string, unknown> | null;
  readonly visible: boolean;
  readonly ready: boolean;
  /** Says something (after its hello, if it hasn't dropped in yet). */
  say(text: string, seconds?: number): this;
  do(action: Action): this;
  remind(what: string | ReminderOptions): Reminder;
  /** Change anything: character, design, size, behavior, name, x, language, lines, sounds, ... */
  set(options: Partial<BuddyOptions>): this;
  /** Climbs away (and comes back with show()). */
  hide(): this;
  show(): this;
  /** Says bye and climbs away for good ({ now: true }: gone at once). */
  remove(options?: { now?: boolean }): void;
  on(event: BuddyEvent | string, fn: (detail: any, buddy: Buddy) => void): this;
  off(event: BuddyEvent | string, fn: (detail: any, buddy: Buddy) => void): this;
}

/** A chat between two buddies: [who (0 or 1), line, action?]. {a} is who speaks first, {b} the other. */
export type Script = Array<[0 | 1, string, Action?]>;

/** Everything the buddies say. Every part is optional: what a pack leaves out comes from English. */
export interface LanguagePack {
  lines?: Partial<Record<'any' | 'hang' | 'ground' | BuiltInCharacter | 'picture' | 'custom', string[]>>;
  hello?: Partial<Record<BuiltInCharacter | 'picture' | 'custom', string>>;
  /** "Hi! I'm {name}! 👋" */
  helloNamed?: string;
  hi?: string;
  shake?: Partial<Record<'any' | BuiltInCharacter | 'picture' | 'custom', string[]>>;
  mode?: Partial<Record<Behavior, string>>;
  idle?: Partial<Record<'wave' | 'scratch' | 'twirl' | 'bounce' | 'kick', string[]>>;
  remind?: Partial<Record<'custom' | 'water' | 'break', { titles?: string[]; done?: string[] }>>;
  remindCall?: string[];
  remindSub?: string;
  /** "Was due {time} · click me when done" */
  remindLate?: string;
  notifyBody?: string;
  chats?: Script[];
  about?: Partial<Record<BuiltInCharacter | 'picture' | 'custom', Script>>;
  together?: Array<{ call: string; action: Action; after: string }>;
  near?: Script[];
  named?: Script[];
  pokeWatch?: string[];
  bumpTalk?: Script[];
  welcome?: Script;
  farewell?: Script;
  worry?: string[];
  names?: Partial<Record<Character | 'picture' | 'custom', string>>;
  /** Any other line list of the English pack (angry, wake, dizzy, whee, ...): see src/lang/en.js. */
  [key: string]: unknown;
}

export interface Config {
  /** Buddies in the same area chat with each other (default true). */
  talk: boolean;
  /** 'auto' (default: lighter on small devices, on battery, and when the device falls behind), 'smooth' or 'light'. */
  performance: 'auto' | 'smooth' | 'light';
  /** The sharpest the canvases get (default 2). */
  maxPixelRatio: number;
  /** Stacking of the whole-page layer (default 2147483000: above everything). */
  zIndex: number;
  /** A picture for reminder notifications. */
  notifyIcon: string | null;
}

export interface DangletsApi {
  readonly version: string;
  /** Adds a buddy: a character name, or options. An array adds several. */
  add(options?: Character | BuddyOptions): Buddy;
  add(options: Array<Character | BuddyOptions>): Buddy[];
  readonly buddies: Buddy[];
  get(id: string): Buddy | null;
  removeAll(options?: { now?: boolean }): void;

  readonly characters: Character[];
  /** The parts there are for made-up characters: { hair: [{ id, label }], ... } */
  readonly parts: Record<string, Array<{ id: string; label: string }>>;
  /** The colours on offer for each colour of a design. */
  readonly colours: Record<string, string[]>;
  readonly presets: Array<{ id: PresetCharacter; name: string; design: Design }>;
  randomDesign(): Design;

  /** A language of your own: only what you want to change (the rest comes from `base`, English by default). */
  addLanguage(code: string, pack: LanguagePack, base?: string): void;
  /** The language for buddies without one of their own. */
  setLanguage(code: string): void;
  /** A language, complete (with English filling the gaps). */
  language(code?: string): LanguagePack;

  readonly sounds: SoundName[];
  /** A sound of your own for every buddy. */
  setSound(name: SoundName, source: SoundSource): void;
  mute(on?: boolean): void;
  setVolume(volume: number): void;

  /** A reminder shown by the first buddy on the page. */
  remind(what: string | ReminderOptions): Reminder;
  cancelReminders(): void;
  /** Asks the visitor to allow notifications (call it from a click). */
  askToNotify(): Promise<NotificationPermission | 'unsupported'>;

  /** Events from every buddy. */
  on(event: BuddyEvent | string, fn: (detail: any, buddy: Buddy | null) => void): void;
  off(event: BuddyEvent | string, fn: (detail: any, buddy: Buddy | null) => void): void;
  configure(options: Partial<Config>): Config;
}

export declare const Danglets: DangletsApi;
export declare const VERSION: string;
export default Danglets;

declare global {
  interface Window {
    Danglets: DangletsApi;
  }
}

// The browser build's pure scripts, shared with the Node tests and the dev
// server, evaluated as classic scripts (their globals are SkySling.*): the
// rules (rules.js: fixed-step slingshot physics, legal actions, scoring,
// hashes and replays), the content (content.js: the 45 Journey stages, the
// lessons, the Daily, the themes), the session (session.js: mode
// orchestration, undo, achievements, progression), the progress document and
// and the game's options (progress.js).
import { loadClassic } from "starhermit:script";

for (const f of [
  "rules.js", "content.js", "session.js", "progress.js",
]) loadClassic(f);

// -- The shapes this client reads -------------------------------------------------
export type Mat = "wood" | "stone" | "ice";
export type Shot = "classic" | "glider" | "heavy";
export interface BlockDef { x: number; y: number; w: number; h: number; mat: Mat }
export interface TargetDef { x: number; y: number; r: number }
export interface Level {
  id: string; version: number; index: number; seed: number; shots: number; par: number; blocks: BlockDef[]; targets: TargetDef[];
  theme: string; tutorial: { step: number; text: string } | null; mastery: boolean; dailyKey?: number; weeklyKey?: number;
  next?: { blocks: BlockDef[]; targets: TargetDef[]; shots: number }[] | null;
}
export interface Block extends BlockDef { id: number; hp: number; alive: boolean; vy: number; falling: boolean }
export interface Target extends TargetDef { id: number; alive: boolean }
export interface State {
  version: number; seed: number; index: number; shots: number; shotsUsed: number; tick: number;
  phase: "aim" | "flight" | "over"; over: boolean; won: boolean; reason: string; invalidActions: number;
  bird: { x: number; y: number; vx: number; vy: number; active: boolean; shot?: Shot };
  blocks: Block[]; targets: Target[]; destroyedBlocks: number; destroyedTargets: number; stage: number; charge: number;
}
export interface Score { targets: number; blocks: number; shotsBonus: number; total: number }
export interface Theme { id: string; name: string; sky: number; water: number; sand: number; foliage: number; accent: number }
export interface Progress {
  v: number; sum: string; stars: Record<string, number>; bestScores: Record<string, number>; achievements: Record<string, boolean>;
  counters: { launches: number; clears: number; streak: number; classicClears?: number; gliderClears?: number; heavyClears?: number }; dailyExcluded: (string | number)[];
}
export interface Options { leftHanded: boolean; timingAssist: boolean }
export interface Result {
  won: boolean; reason: string; score: Score; invalidActions: number; ticks: number; shotsUsed: number; shots: number; ranked: boolean;
}
export type Screen = "boot" | "title" | "mode-select" | "active" | "resolving" | "paused" | "results";
export type SimEvent =
  | { type: "impact"; id: number; dmg: number } | { type: "block-down"; id: number; mat: Mat } | { type: "target-down"; id: number }
  | { type: "win" } | { type: "lose" } | { type: "settled" }
  | { type: "skill"; shot: Shot } | { type: "charge" } | { type: "stage"; stage: number };
export type SessionEvent =
  | { type: "sim"; sim: SimEvent } | { type: "results"; result: Result } | { type: "achievement"; key: string }
  | { type: "progress"; progress: Progress } | { type: "screen"; from: Screen; to: Screen; reason: string }
  | { type: "invalid"; reason: string } | { type: "launch"; vx: number; vy: number } | { type: "undo" }
  | { type: "shake" } | { type: "settings" } | { type: "round-start"; mode: string; level: Level };
export interface Session {
  screen: Screen; mode: string | null; level: Level | null; state: State | null; snapshots: string[]; progress: Progress; ranked: boolean;
  shot: Shot; mark: number | null;
  on(fn: (e: SessionEvent) => void): void;
  setScreen(screen: Screen, reason?: string): void;
  startRound(mode: string, ref?: number | Date): { ok: boolean; reason?: string };
  legal(): { canLaunch: boolean; reason: string };
  selectShot(shot: Shot): boolean;
  shotLevel(shot: Shot): number;
  setMark(blockId: number | null): boolean;
  skill(): { ok: boolean; reason?: string };
  shake(): { ok: boolean; reason?: string };
  launch(cmdId: string, vx: number, vy: number): { ok: boolean; reason?: string };
  tick(): SimEvent[];
  skip(): void;
  undo(): { ok: boolean; reason?: string };
  pause(): void;
  resume(): void;
}

interface RulesApi {
  RULES_VERSION: number; GRAVITY: number; STEP: number; SLING_X: number; SLING_Y: number; BIRD_R: number;
  MAX_PULL: number; LAUNCH_POWER: number; MAX_SPEED: number;
  SHOTS: Record<Shot, { gravity: number; radius: number; impact: number }>;
  mulberry32(seed: number): () => number;
  computeScore(s: State): Score;
  markAssist(s: State, vx: number, vy: number, shot: Shot, mark: number): { vx: number; vy: number };
}
interface ContentApi {
  CONTENT_VERSION: number; LEVEL_COUNT: number; THEMES: Theme[]; LESSONS: { id: string; levelIndex: number; title: string; text: string }[];
  getLevel(i: number): Level | null;
  weeklyKey(d?: Date): number;
}
interface SessionApi {
  Session: new () => Session;
  ACHIEVEMENTS: { key: string; name: string; desc: string }[];
}
interface ProgressApi {
  DEFAULT_OPTIONS: Options; OPTION_KEYS: (keyof Options)[]; BROWSER_KEYS: string[];
  emptyProgress(): Progress; normalizeProgress(raw: unknown): Progress; mergeProgress(remote: unknown, local: unknown): Progress;
  same(a: unknown, b: unknown): boolean; readForeign(text: string | null): Progress | null;
  pickOption(key: string, v: unknown): boolean | undefined;
}
const SS = (globalThis as unknown as {
  SkySling: {
    rules: RulesApi; content: ContentApi; session: SessionApi; progress: ProgressApi;
  };
}).SkySling;
export const Rules = SS.rules;
export const Content = SS.content;
export const SessionMod = SS.session;
export const Prog = SS.progress;

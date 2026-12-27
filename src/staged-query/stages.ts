import type { AtomicMutation, AtomicRecord } from "./atomic";
import type {
  InsertOptions,
  QueryValue,
  StagedObject,
  Value,
  WriteDocument,
} from "./common";
import type { InstanceId } from "./schema";
import type { Query } from "./query";
import type { ValueProxyOrValue } from "./valueproxy";

/** A scalar key `getAll` matches against an index. */
export type SelectionKey = string | number | boolean;

/** One value an index holds. A `null` is a value, not an open bound. */
export type IndexValue = SelectionKey | Date | null;

/**
 * A bound `between` compares an index against: one value, or the values of a
 * compound index in its field order. RethinkDB alone ranges over a compound
 * index; MongoDB, PostgreSQL and MySQL refuse it.
 */
export type IndexBound = IndexValue | IndexValue[];

/**
 * The keys `getAll` matches: one key, a list of keys, or a list of compound
 * keys, each holding a compound index's values in its field order. `K` is the
 * type of a single key, so a proxy of any `SelectionKey` member, such as a row
 * field typed `string`, is a key.
 */
export type IndexKeys<K extends SelectionKey = SelectionKey> =
  | ValueProxyOrValue<K>
  | ValueProxyOrValue<K>[]
  | SelectionKey[][];

/** A recorded `func` stage: a callback body an adapter translates. */
export type Func = QueryStage<"func">;
type NoOptions = undefined;

interface Recorded<Options, Args extends readonly unknown[]> {
  options: Options;
  args: Args;
}

type FieldOptions = { field?: string };

/**
 * The options and arguments of every stage the builders record, by stage name.
 * Adapters read a stage through `QueryStage<Name>`, which this map types.
 */
export interface QueryStageMap {
  schema: Recorded<{ id: string }, []>;
  instance: Recorded<{ id?: InstanceId }, []>;
  createInstance: Recorded<{ id?: string }, []>;
  destroyInstance: Recorded<{ id?: string }, []>;
  listInstances: Recorded<NoOptions, []>;
  waitForIndexes: Recorded<NoOptions, []>;
  table: Recorded<{ id: string }, []>;

  arg: Recorded<NoOptions, [id: number]>;
  func: Recorded<NoOptions, [argIds: number[], body: QueryValue]>;
  constant: Recorded<NoOptions, [value: QueryValue]>;

  atomicMutation: Recorded<
    NoOptions,
    [key: string, request: AtomicMutation<AtomicRecord>]
  >;
  insert: Recorded<
    InsertOptions | undefined,
    [documents: WriteDocument | WriteDocument[]]
  >;
  update:
    | Recorded<{ by: "function" }, [updater: Func]>
    | Recorded<{ by: "document" }, [document: WriteDocument]>;
  replace: Recorded<NoOptions, [document: WriteDocument]>;
  delete: Recorded<NoOptions, []>;
  changes: Recorded<NoOptions, []>;
  get: Recorded<NoOptions, [key: ValueProxyOrValue<string>]>;
  getAll: Recorded<{ index?: string }, [keys: IndexKeys]>;
  between: Recorded<{ index: string }, [low: IndexBound, high: IndexBound]>;

  key: Recorded<
    NoOptions,
    [key: StagedObject | string, defaultValue?: QueryValue]
  >;
  default: Recorded<NoOptions, [value: QueryValue]>;
  map: Recorded<NoOptions, [mapper: Func]>;
  filter: Recorded<NoOptions, [predicate: Func]>;
  pluck: Recorded<NoOptions, [fields: string[]]>;
  without: Recorded<NoOptions, [fields: string[]]>;
  union: Recorded<NoOptions, [other: Query<unknown[]>]>;
  join: Recorded<
    { innerOnly: boolean },
    [right: Query<unknown[]>, predicate: Func, mapper: Func]
  >;
  lookup: Recorded<
    { localKey: string; otherKey: string },
    [other: Query<unknown[]>]
  >;
  group: Recorded<{ index: string }, [mapper: Func]>;
  orderBy: Recorded<{ index: string; direction?: "asc" | "desc" }, []>;
  slice: Recorded<NoOptions, [offset: Value<number>, count?: Value<number>]>;
  nth: Recorded<NoOptions, [index: Value<number>]>;
  count: Recorded<FieldOptions, []>;
  sum: Recorded<FieldOptions, []>;
  avg: Recorded<FieldOptions, []>;
  min: Recorded<FieldOptions, []>;
  max: Recorded<FieldOptions, []>;
  distinct: Recorded<FieldOptions, []>;

  and: Recorded<
    NoOptions,
    [value: ValueProxyOrValue<boolean | null | undefined>]
  >;
  or: Recorded<
    NoOptions,
    [value: ValueProxyOrValue<boolean | null | undefined>]
  >;
  not: Recorded<NoOptions, []>;
  eq: Recorded<NoOptions, [value: QueryValue]>;
  ne: Recorded<NoOptions, [value: QueryValue]>;
  add: Recorded<
    NoOptions,
    [value: StagedObject | number | string | readonly QueryValue[] | null]
  >;
  sub: Recorded<NoOptions, [value: QueryValue]>;
  mul: Recorded<NoOptions, [value: Value<number>]>;
  div: Recorded<NoOptions, [value: Value<number>]>;
  mod: Recorded<NoOptions, [value: ValueProxyOrValue<number>]>;
  round: Recorded<NoOptions, []>;
  ceil: Recorded<NoOptions, []>;
  floor: Recorded<NoOptions, []>;
  bit_and: Recorded<NoOptions, [value: ValueProxyOrValue<number>]>;
  bit_or: Recorded<NoOptions, [value: ValueProxyOrValue<number>]>;
  bit_xor: Recorded<NoOptions, [value: ValueProxyOrValue<number>]>;
  bit_not: Recorded<NoOptions, []>;
  bit_lshift: Recorded<NoOptions, [value: ValueProxyOrValue<number>]>;
  bit_rshift: Recorded<
    { preserveSign: boolean } | undefined,
    [value: ValueProxyOrValue<number>]
  >;
  cmp_gt: Recorded<NoOptions, [value: QueryValue]>;
  cmp_ge: Recorded<NoOptions, [value: QueryValue]>;
  cmp_lt: Recorded<NoOptions, [value: QueryValue]>;
  cmp_le: Recorded<NoOptions, [value: QueryValue]>;

  date_during: Recorded<
    NoOptions,
    [left: StagedObject | Date | number, right: StagedObject | Date | number]
  >;
  date_with_timezone: Recorded<
    NoOptions,
    [timezone: ValueProxyOrValue<string>]
  >;
  date_tod: Recorded<NoOptions, []>;
  date_year: Recorded<NoOptions, []>;
  date_month: Recorded<NoOptions, []>;
  date_day: Recorded<NoOptions, []>;
  date_dow: Recorded<NoOptions, []>;
  date_doy: Recorded<NoOptions, []>;
  date_hours: Recorded<NoOptions, []>;
  date_minutes: Recorded<NoOptions, []>;
  date_seconds: Recorded<NoOptions, []>;
  date_epoch: Recorded<NoOptions, []>;

  str_split: Recorded<{ separator?: string; maxSplits?: number }, []>;
  str_concat: Recorded<NoOptions, [value: ValueProxyOrValue<string>]>;
  str_upcase: Recorded<NoOptions, []>;
  str_downcase: Recorded<NoOptions, []>;
  str_len: Recorded<NoOptions, []>;
  str_match: Recorded<NoOptions, [regex: ValueProxyOrValue<string>]>;

  arr_index: Recorded<NoOptions, [index: ValueProxyOrValue<number>]>;
  arr_includes: Recorded<NoOptions, [value: QueryValue]>;
  arr_slice: Recorded<
    NoOptions,
    [start: ValueProxyOrValue<number>, end?: ValueProxyOrValue<number>]
  >;
  arr_map: Recorded<NoOptions, [mapper: Func]>;
  arr_filter: Recorded<NoOptions, [predicate: Func]>;
  arr_empty: Recorded<NoOptions, []>;
  arr_count: Recorded<NoOptions, []>;
  arr_sum: Recorded<NoOptions, []>;
  arr_avg: Recorded<NoOptions, []>;
  arr_min: Recorded<NoOptions, []>;
  arr_max: Recorded<NoOptions, []>;

  obj_index: Recorded<NoOptions, [key: QueryValue, defaultValue?: QueryValue]>;
  obj_merge: Recorded<NoOptions, [value: QueryValue]>;
  obj_keys: Recorded<NoOptions, []>;
  obj_values: Recorded<NoOptions, []>;
  obj_has: Recorded<NoOptions, [fields: string[]]>;
}

export type QueryStageName = keyof QueryStageMap;

type RecordedStage<Stage extends QueryStageName, Entry> =
  Entry extends Recorded<infer Options, infer Args>
    ? { stage: Stage; args: Args } & (undefined extends Options
        ? { options?: Options }
        : { options: Options })
    : never;

/**
 * A recorded stage. `QueryStage` alone is the union of every stage, which an
 * adapter narrows on `stage`; `QueryStage<"get">` is one stage. A stage with
 * several recorded shapes, such as `update`, is their union. Checking
 * `options` does not narrow `args`, so an adapter narrows through the guard
 * for it, such as `UpdatesByFunction`.
 */
export type QueryStage<Name extends QueryStageName = QueryStageName> = {
  [Stage in Name]: RecordedStage<Stage, QueryStageMap[Stage]>;
}[Name];

type RecordedCall<Entry> =
  Entry extends Recorded<infer Options, infer Args>
    ? Args extends []
      ? undefined extends Options
        ? [options?: Options]
        : [options: Options]
      : [options: Options, ...args: Args]
    : never;

type StageCall<Name extends QueryStageName> = RecordedCall<QueryStageMap[Name]>;

/**
 * Records one stage, typed by its name. A stage that takes no arguments may
 * leave out options it does not require.
 */
export function QueryStage<Name extends QueryStageName>(
  stage: Name,
  ...call: StageCall<Name>
): QueryStage<Name>;
export function QueryStage<Name extends QueryStageName>(
  stage: Name,
  ...[options, ...args]: StageCall<Name>
) {
  return { stage, options, args };
}

/** Tells whether `stage` records the stage `name`, narrowing it to that stage. */
export function IsQueryStage<Name extends QueryStageName>(
  stage: QueryStage | undefined,
  name: Name,
): stage is Extract<QueryStage, { stage: Name }> {
  return stage?.stage === name;
}

/**
 * Tells whether an `update` stage takes a function, narrowing `args[0]` to
 * `Func`. In the `false` branch `args[0]` is a `WriteDocument`.
 */
export function UpdatesByFunction(
  stage: QueryStage<"update">,
): stage is Extract<QueryStage<"update">, { options: { by: "function" } }> {
  return stage.options.by === "function";
}

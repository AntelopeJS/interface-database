import { EventProxy, InterfaceFunction } from "@antelopejs/interface-core";

import {
  IsQueryStage,
  IsStagedObject,
  QueryStage,
  StagedObject,
  UpdatesByFunction,
  type QueryRecord,
  type QueryValue,
  type WriteDocument,
  type WriteValue,
} from "./staged-query/common";
import { Query as StagedQuery, type QueryYield } from "./staged-query/query";
import type { InstanceId } from "./staged-query/schema";

/** @internal */
export const RunQuery =
  InterfaceFunction<(query: StagedObject["stages"]) => any>();
/**
 * Reads a cursor of staged `stages`, identified by `reqId`. Drivers implement it.
 *
 * The first read of `reqId` opens the cursor with `stages`. Later reads continue it.
 *
 * A read resolves with the next batch: at least one row, in query order, and every row the driver
 * already holds or gets in one native fetch. It never waits for more rows once it has one, so a
 * change feed hands over each event as soon as it arrives.
 *
 * An empty array means the cursor is exhausted. The driver has released it, and the consumer never
 * reads `reqId` again.
 *
 * A rejected read has released the cursor. The consumer never reads `reqId` again.
 *
 * The first read rejects when the query is a write, an insert, an update, a replace or a delete, and
 * the driver writes nothing: only `run()` runs a write.
 * @internal
 */
export const ReadCursor =
  InterfaceFunction<
    (reqId: number, stages: StagedObject["stages"]) => unknown[]
  >();
/**
 * Releases the cursor `reqId`. A read of it in flight settles, with `[]` or a rejection, and the
 * consumer ignores either. It is a no-op for a cursor already released or never opened.
 * @internal
 */
export const CloseCursor = InterfaceFunction<(reqId: number) => void>();

let nextReqId = 0;

/** A batch read in flight: it settles once its batch is stored, or earlier on `return()` or `throw()`. */
function pendingRead() {
  let resolve: () => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const settled = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { settled, resolve, reject };
}

class IterableCursor implements AsyncGenerator<any, void, unknown> {
  private readonly reqId = nextReqId++;
  private rows: Iterator<unknown> = [].values();
  private ended = false;
  private read?: ReturnType<typeof pendingRead>;

  public constructor(private readonly stages: StagedObject["stages"]) {}

  public async next(): Promise<IteratorResult<any, void>> {
    for (;;) {
      const row = this.rows.next();
      if (!row.done) {
        return { done: false, value: row.value };
      }
      if (this.ended) {
        return { done: true, value: undefined };
      }
      this.read ??= this.readBatch();
      await this.read.settled;
    }
  }

  public async return(): Promise<IteratorResult<any, void>> {
    this.release()?.resolve();
    await CloseCursor(this.reqId);
    return { done: true, value: undefined };
  }

  public async throw(
    e: Parameters<AsyncGenerator["throw"]>[0],
  ): Promise<IteratorResult<any, void>> {
    this.release()?.reject(e);
    await CloseCursor(this.reqId);
    throw e;
  }

  [Symbol.asyncIterator](): AsyncGenerator<any, void, unknown> {
    return this;
  }

  private release() {
    const read = this.read;
    this.ended = true;
    this.rows = [].values();
    this.read = undefined;
    return read;
  }

  private readBatch() {
    const read = pendingRead();
    void ReadCursor(this.reqId, this.stages).then(
      (batch) => {
        if (this.read !== read) {
          return;
        }
        this.read = undefined;
        if (batch.length === 0) {
          this.ended = true;
        } else {
          this.rows = batch.values();
        }
        read.resolve();
      },
      (error: unknown) => {
        if (this.read !== read) {
          return;
        }
        this.read = undefined;
        this.ended = true;
        read.reject(error);
      },
    );
    return read;
  }
}

export interface QueryExecution<T> {
  run(): Promise<T>;
  cursor(): AsyncGenerator<QueryYield<T>["item"], void, unknown>;
  [Symbol.asyncIterator](): AsyncGenerator<
    QueryYield<T>["item"],
    void,
    unknown
  >;
}

declare module "./staged-query/query" {
  interface Query<T> extends QueryExecution<T> {}
}

/**
 * A kind of write. An insert with a `conflict` option is an `"upsert"`: each
 * row it names may be created or overwritten. An atomic mutation is the update
 * or the delete it applies.
 */
export type WriteOperation =
  | "insert"
  | "upsert"
  | "update"
  | "replace"
  | "delete";

/** One write a query ran, as a write observer sees it. */
export interface WriteEvent {
  /** ID of the schema written to. */
  schema: string;
  /** ID of the instance written to, as the query names it. */
  instance: InstanceId | undefined;
  /** Name of the table written to. */
  table: string;
  operation: WriteOperation;
  /**
   * Primary keys of the written rows: the keys an insert returned, or the
   * literal key of a `get()` or an atomic mutation. `undefined` when the query
   * names no row, such as a write on `filter()`, `getAll()`, the whole table or
   * a `get()` of a computed key.
   */
  ids: readonly string[] | undefined;
  /**
   * Top-level fields the write sets to a value: those of the inserted
   * documents, of the update document or replacement, of the object an updater
   * returns, or of an atomic patch with its revision field. `undefined` when an
   * updater returns a computed value. Empty for a delete.
   */
  fields: readonly string[] | undefined;
  /**
   * The rows `ids` named, read just before the write, as stored. A row that did
   * not exist is left out. Present only for a table opted in with
   * `readRowsBeforeWrites` and a write that names its rows by literal key, and
   * absent when that read failed or returned a row that is not a
   * `WriteDocument`, or when the write ran in a batch.
   */
  before?: readonly Readonly<WriteDocument>[];
}

/**
 * Observers of every write a query runs: insert, update, replace, delete and
 * applied atomic mutation. Each observer runs once per write, after the
 * database accepted it and before `run()` resolves, in the context of the
 * module that registered it. A write that rejects, that the database reports
 * wrote no row, or an atomic mutation whose outcome is not `"applied"`, even
 * `"unknown"`, reaches no observer. A write read through `cursor()` is refused,
 * so it reaches no observer either. A throwing observer never changes the
 * write's result, and its error is dropped: an observer catches and handles its
 * own errors, and an asynchronous observer its own rejections.
 */
export const WriteObservers = new EventProxy<(event: WriteEvent) => void>(
  "interface-database/WriteObservers",
);

const tablesReadBeforeWrites = new Map<string, number>();

function tableKey(schema: string, table: string): string {
  return JSON.stringify([schema, table]);
}

/**
 * Opts the table `table` of the schema `schema` in to `WriteEvent.before`: a
 * write on it that names its rows by literal key, an update, replace or delete
 * on `get()` of a key or an atomic mutation, first reads those rows and hands
 * them to the write observers. `schema` is the schema ID and `table` the table
 * name, as in `WriteEvent`.
 *
 * Registrations count: the table stays opted in until every caller has
 * withdrawn its own. The returned function withdraws one registration, and
 * calling it again does nothing.
 *
 * The read is not atomic with the write: another write may land in between.
 * It costs one extra read per keyed write on the table. An insert, an upsert
 * and a write on `filter()` or `getAll()` get no `before` and no extra read.
 */
export function readRowsBeforeWrites(
  schema: string,
  table: string,
): () => void {
  const key = tableKey(schema, table);
  tablesReadBeforeWrites.set(key, (tablesReadBeforeWrites.get(key) ?? 0) + 1);
  let withdrawn = false;
  return () => {
    if (withdrawn) {
      return;
    }
    withdrawn = true;
    const remaining = (tablesReadBeforeWrites.get(key) ?? 1) - 1;
    if (remaining > 0) {
      tablesReadBeforeWrites.set(key, remaining);
    } else {
      tablesReadBeforeWrites.delete(key);
    }
  };
}

/** A driver result that can report a write: inserted keys, a row count or an applied atomic mutation. */
type WriteResult = string[] | number | "applied";

/**
 * A write read from a query's stages before it runs, since a driver may add
 * fields to the documents it writes. `reports` names what in the driver result
 * shows that it wrote: the inserted keys, a row count, or an atomic outcome.
 */
type PlannedWrite =
  | { reports: "keys"; event: Omit<WriteEvent, "ids"> }
  | { reports: "rows" | "outcome"; event: WriteEvent };

type Target = Pick<WriteEvent, "schema" | "instance" | "table">;

function isKey(value: unknown): value is string {
  return typeof value === "string";
}

/** @internal */
export function IsWriteResult<V>(value: V): value is V & WriteResult {
  return (
    (Array.isArray(value) && value.every(isKey)) ||
    typeof value === "number" ||
    value === "applied"
  );
}

function isFieldRecord(value: QueryValue): value is QueryRecord {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date) &&
    !IsStagedObject(value)
  );
}

function fieldsOf(record: QueryRecord): string[] {
  return Object.keys(record).filter((field) => record[field] !== undefined);
}

function keyOf(selection: QueryStage[]): string[] | undefined {
  const [only, ...rest] = selection;
  if (rest.length > 0 || !IsQueryStage(only, "get")) {
    return undefined;
  }
  const [key] = only.args;
  return IsStagedObject(key) ? undefined : [key];
}

function planWrite(
  target: Target,
  terminal: QueryStage,
  selection: QueryStage[],
): PlannedWrite | undefined {
  switch (terminal.stage) {
    case "insert": {
      const documents = [terminal.args[0]].flat();
      const fields = documents.flatMap(fieldsOf);
      return {
        reports: "keys",
        event: {
          ...target,
          operation: terminal.options?.conflict ? "upsert" : "insert",
          fields: [...new Set(fields)],
        },
      };
    }
    case "update": {
      const body = UpdatesByFunction(terminal)
        ? terminal.args[0].args[1]
        : terminal.args[0];
      return {
        reports: "rows",
        event: {
          ...target,
          operation: "update",
          ids: keyOf(selection),
          fields: isFieldRecord(body) ? fieldsOf(body) : undefined,
        },
      };
    }
    case "replace":
      return {
        reports: "rows",
        event: {
          ...target,
          operation: "replace",
          ids: keyOf(selection),
          fields: fieldsOf(terminal.args[0]),
        },
      };
    case "delete":
      return {
        reports: "rows",
        event: {
          ...target,
          operation: "delete",
          ids: keyOf(selection),
          fields: [],
        },
      };
    case "atomicMutation": {
      const [key, request] = terminal.args;
      return {
        reports: "outcome",
        event:
          request.type === "update"
            ? {
                ...target,
                operation: "update",
                ids: [key],
                fields: [...Object.keys(request.patch), request.revisionField],
              }
            : { ...target, operation: "delete", ids: [key], fields: [] },
      };
    }
    default:
      return undefined;
  }
}

/**
 * The write that a query of one table ends in, or `undefined` for any other query.
 * @internal
 */
export function PlanWriteOf(stages: QueryStage[]): PlannedWrite | undefined {
  const [schema, instance, table, ...selection] = stages;
  const terminal = selection.pop();
  if (
    !IsQueryStage(schema, "schema") ||
    !IsQueryStage(instance, "instance") ||
    !IsQueryStage(table, "table") ||
    terminal === undefined
  ) {
    return undefined;
  }
  const target: Target = {
    schema: schema.options.id,
    instance: instance.options.id,
    table: table.options.id,
  };
  return planWrite(target, terminal, selection);
}

function writtenEvent(
  planned: PlannedWrite,
  result: WriteResult,
): WriteEvent | undefined {
  switch (planned.reports) {
    case "keys":
      return Array.isArray(result) && result.length > 0
        ? { ...planned.event, ids: [...result] }
        : undefined;
    case "rows":
      return result === 0 ? undefined : planned.event;
    case "outcome":
      return result === "applied" ? planned.event : undefined;
  }
}

function isWriteValue(value: unknown): value is WriteValue {
  if (Array.isArray(value)) {
    return value.every(isWriteValue);
  }
  switch (typeof value) {
    case "string":
    case "number":
    case "boolean":
    case "undefined":
      return true;
    case "object":
      return value === null || value instanceof Date || isWriteDocument(value);
    default:
      return false;
  }
}

function isWriteDocument(value: unknown): value is WriteDocument {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date) &&
    Object.values(value).every(isWriteValue)
  );
}

async function readRows(
  stages: QueryStage[],
  ids: readonly string[],
): Promise<WriteEvent["before"]> {
  try {
    const rows: unknown[] = await Promise.all(
      ids.map((id) =>
        RunQuery([...stages.slice(0, 3), QueryStage("get", undefined, id)]),
      ),
    );
    const stored = rows.filter((row) => row !== null && row !== undefined);
    return stored.every(isWriteDocument) ? stored : undefined;
  } catch {
    return undefined;
  }
}

function readBefore(
  stages: QueryStage[],
  planned: PlannedWrite | undefined,
): Promise<WriteEvent["before"]> | undefined {
  if (!planned || planned.reports === "keys") {
    return undefined;
  }
  const { schema, table, ids } = planned.event;
  return ids && tablesReadBeforeWrites.has(tableKey(schema, table))
    ? readRows(stages, ids)
    : undefined;
}

function run<T>(this: StagedQuery<T>): Promise<T> {
  const stages = this.build();
  const planned = PlanWriteOf(stages);
  const reading = readBefore(stages, planned);
  return reading
    ? reading.then((before) => write<T>(stages, planned, before))
    : write<T>(stages, planned, undefined);
}

function write<T>(
  stages: QueryStage[],
  planned: PlannedWrite | undefined,
  before: WriteEvent["before"],
): Promise<T> {
  return RunQuery(stages).then((result: T) => {
    if (planned && IsWriteResult(result)) {
      EmitWrite(planned, result, before);
    }
    return result;
  });
}

/**
 * Tells the write observers of a planned write, when `result` shows that it wrote.
 * @internal
 */
export function EmitWrite(
  planned: PlannedWrite,
  result: WriteResult,
  before?: WriteEvent["before"],
): void {
  const event = writtenEvent(planned, result);
  if (event) {
    WriteObservers.emit(before ? { ...event, before } : event);
  }
}

function cursor<T>(
  this: StagedQuery<T>,
): AsyncGenerator<QueryYield<T>["item"], void, unknown> {
  return new IterableCursor(this.build());
}

function iterate<T>(
  this: StagedQuery<T>,
): AsyncGenerator<QueryYield<T>["item"], void, unknown> {
  return this.cursor();
}

Object.defineProperties(StagedQuery.prototype, {
  run: { configurable: true, value: run, writable: true },
  cursor: { configurable: true, value: cursor, writable: true },
  [Symbol.asyncIterator]: {
    configurable: true,
    value: iterate,
    writable: true,
  },
});

export { StagedQuery as Query };
export { IsQuery } from "./staged-query/query";

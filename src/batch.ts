import { EmitWrite, IsWriteResult, PlanWriteOf, Query } from "./query";
import { IsQueryStage, QueryStage } from "./staged-query/common";
import { isKindHolder, MarkKind } from "./staged-query/kind";
import { SchemaInstance } from "./staged-query/schema";

declare module "./staged-query/stages" {
  interface QueryStageMap {
    batch: { options: undefined; args: Query<unknown>[] };
  }
}

/** What `run()` of each of `Queries` resolves to, in their order. */
type BatchResults<Queries extends readonly Query<unknown>[]> = {
  -readonly [At in keyof Queries]: Queries[At] extends Query<infer Result>
    ? Result
    : never;
};

declare module "./staged-query/schema" {
  interface SchemaInstance<T> {
    /**
     * Groups queries on tables of this instance so they apply all or none.
     *
     * `run()` runs them in order in one transaction and resolves to their
     * results, in the same order. A query reads what the ones before it wrote.
     * When one fails, `run()` rejects with its error and nothing is stored. An
     * atomic mutation that is not `"applied"` fails the batch with a
     * {@link BatchNotAppliedError}.
     *
     * Every query is built before the first one runs, so a write cannot use
     * what an earlier query of the batch read.
     *
     * A database that cannot run them in one transaction rejects the batch and
     * stores nothing.
     *
     * @param queries Queries on tables of this instance, change feeds excluded
     * @returns The batch, which stores nothing until `run()`
     */
    batch<const Queries extends readonly Query<unknown>[]>(
      queries: Queries,
    ): Batch<BatchResults<Queries>>;
  }
}

/** Queries that apply all or none, in order. Its result is the list of theirs. */
export class Batch<Results extends readonly unknown[]> extends Query<Results> {
  public override async run(): Promise<Results> {
    const planned = BatchQueries(this.build())?.map(PlanWriteOf) ?? [];
    const results = await super.run();
    for (const [at, write] of planned.entries()) {
      const result = results[at];
      if (write && IsWriteResult(result)) {
        EmitWrite(write, result);
      }
    }
    return results;
  }

  public override cursor(): never {
    throw new TypeError("A batch cannot be executed as a cursor");
  }
}

const NOT_APPLIED_KIND = Symbol.for(
  "@antelopejs/interface-database/BatchNotAppliedError@1",
);

/**
 * Thrown by a database module when an atomic mutation of a batch is not
 * `"applied"`: its record is missing or changed since it was read. Nothing of
 * the batch is stored.
 */
export class BatchNotAppliedError extends Error {
  /** @param position Position of the atomic mutation in the batch, from 1 */
  public constructor(public readonly position: number) {
    super(
      `Query ${position} of the batch is an atomic mutation that did not apply, so nothing of the batch is stored`,
    );
    this.name = "BatchNotAppliedError";
  }
}

MarkKind(BatchNotAppliedError.prototype, NOT_APPLIED_KIND);

/**
 * Whether a value is a {@link BatchNotAppliedError}, thrown by any instance of
 * this interface. Unlike `instanceof`, it also recognises the error of a
 * database module bound to another copy of this interface.
 *
 * @param value Value to test
 * @returns True if the value is such an error
 */
export function IsBatchNotAppliedError(
  value: unknown,
): value is BatchNotAppliedError {
  return isKindHolder(value) && value[NOT_APPLIED_KIND] === true;
}

/**
 * The stages of each query of a batch, in order, or `undefined` when `stages`
 * record another query. Drivers read the batch they are asked to run with it.
 * @internal
 */
export function BatchQueries(stages: QueryStage[]): QueryStage[][] | undefined {
  const last = stages.at(-1);
  return IsQueryStage(last, "batch")
    ? last.args.map((query) => query.build())
    : undefined;
}

/** Whether both queries open with the same schema and the same instance. */
function sharesInstance(
  [schema, instance]: QueryStage[],
  [otherSchema, otherInstance]: QueryStage[],
): boolean {
  return (
    IsQueryStage(schema, "schema") &&
    IsQueryStage(otherSchema, "schema") &&
    IsQueryStage(instance, "instance") &&
    IsQueryStage(otherInstance, "instance") &&
    schema.options.id === otherSchema.options.id &&
    instance.options.id === otherInstance.options.id
  );
}

function validateQuery(
  position: number,
  stages: QueryStage[],
  target: QueryStage[],
): void {
  if (!IsQueryStage(stages[2], "table") || !sharesInstance(stages, target)) {
    throw new TypeError(
      `Query ${position} of the batch must read or write a table of the batch's own schema instance`,
    );
  }
  if (IsQueryStage(stages.at(-1), "changes")) {
    throw new TypeError(
      `Query ${position} of the batch is a change feed, which never ends`,
    );
  }
}

function batch(
  this: SchemaInstance<unknown>,
  queries: readonly Query<unknown>[],
): Batch<unknown[]> {
  const target = this.build();
  for (const [at, query] of queries.entries()) {
    validateQuery(at + 1, query.build(), target);
  }
  return new Batch(QueryStage("batch", undefined, ...queries), this);
}

Object.defineProperty(SchemaInstance.prototype, "batch", {
  configurable: true,
  value: batch,
  writable: true,
});

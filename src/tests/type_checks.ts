import type { AtomicUpdate, Query, Schema, SchemaInstance, Table } from "..";
import type { ExtractType, WriteValue } from "../common";
import type { FieldType, StringFieldType } from "../schema";
import type { ValueProxy } from "../valueproxy";
import type { Vehicle } from "./datasets/vehicles";
import type { Exact } from "./helpers/same-type";

interface Account {
  _id?: string;
  balance: number;
}

type Bank = SchemaInstance<{ accounts: Account }>;
type Codec = Exclude<FieldType, StringFieldType>;
type Accepts<Target, Value> = [Value] extends [Target] ? true : false;
type Expression = ValueProxy<string> | readonly Expression[];
type Extracted = string | readonly Extracted[];

/** Calls whose result types the checks read. Nothing runs them. */
export const calls = {
  codecProperties: (codec: Codec) => Object.entries(codec),
  batch: (bank: Bank) => {
    const accounts = bank.table("accounts");
    return bank.batch([
      accounts.insert({ balance: 1 }),
      accounts.get("a").update({ balance: 2 }),
      accounts.orderBy("balance"),
    ]);
  },
  updateRowByDocument: (vehicles: Table<Vehicle>) =>
    vehicles.get("a").update({ price: 1 }),
  updateRowByFunction: (vehicles: Table<Vehicle>) =>
    vehicles.get("a").update(() => ({ price: 2 })),
  updateTable: (vehicles: Table<Vehicle>) => vehicles.update({ price: 1 }),
  selectRow: (vehicles: Table<Vehicle>) => vehicles.get("a"),
};

type Result<Name extends keyof typeof calls> = ReturnType<(typeof calls)[Name]>;
type Checked<Checks extends Record<string, true>> = Checks;

/** Facts that hold at compile time only: `tsc` refuses this file when one of them stops being `true`. */
export type TypeChecks = Checked<{
  codecPropertiesAreUnknown: Exact<
    Result<"codecProperties">[number][1],
    unknown
  >;
  schemaGetClaimsNoDefinition: Exact<
    NonNullable<ReturnType<typeof Schema.get>>["definition"],
    unknown
  >;
  batchResolvesToTheResultsOfItsQueries: Exact<
    Awaited<ReturnType<Result<"batch">["run"]>>,
    [string[], number, Account[]]
  >;
  rowUpdateByDocumentCounts: Exact<
    Result<"updateRowByDocument">,
    Query<number>
  >;
  rowUpdateByFunctionCounts: Exact<
    Result<"updateRowByFunction">,
    Query<number>
  >;
  tableUpdateCounts: Exact<Result<"updateTable">, Query<number>>;
  atomicUpdateRefusesNullRevision: Exact<
    Accepts<AtomicUpdate<Account>["expectedRevision"], null>,
    false
  >;
  atomicMutationRefusesListKey: Exact<
    Accepts<Parameters<Table<Account>["atomicMutation"]>[0], string[]>,
    false
  >;
  atomicUpdateRefusesFunctionPatch: Exact<
    Accepts<AtomicUpdate<Account>["patch"], () => Account>,
    false
  >;
  extractKeepsAValueThatContainsItself: Exact<
    ExtractType<WriteValue>,
    WriteValue
  >;
  extractReadsProxiesInAListThatContainsItself: Exact<
    ExtractType<Expression>,
    Extracted
  >;
  extractKeepsThePositionsOfAReadonlyTuple: Exact<
    ExtractType<readonly [ValueProxy<string>, ValueProxy<number>]>,
    readonly [string, number]
  >;
  rowSelectionHasNoAtomicMutation: Exact<
    Accepts<keyof Result<"selectRow">, "atomicMutation">,
    false
  >;
}>;

import { expect } from "chai";
import { Stream, ValueProxy, type Datum } from "..";
import { QueryStage, type QueryValue } from "../common";
import type { Same } from "./helpers/same-type";

type Person = {
  name: string;
  age: number;
  bornAt: Date | null;
  address: { street: string };
  tags: string[];
};

interface Address {
  street: string;
}

type Field = string | number | null | Date | Field[] | FieldRecord;

interface FieldRecord {
  [field: string]: Field | undefined;
}

const row = ValueProxy.arg<Person>(0);
const people = new Stream<Person>(QueryStage("arg", undefined, 5));

function lastStageOf(proxy: ValueProxy<object>) {
  return proxy.build().at(-1);
}

describe("Query values", () => {
  it("Records a nested record operand as it was given", () => {
    const operand: QueryValue = {
      at: new Date(0),
      tags: ["a", null],
      nested: { n: 1, none: undefined },
    };
    expect(ValueProxy.constant(operand).build().at(-1)).to.deep.equal({
      stage: "constant",
      options: undefined,
      args: [operand],
    });
  });

  it("Keeps the widened type of a constant", () => {
    const proxy = ValueProxy.constant(25);
    const widened: Same<typeof proxy, ValueProxy<number>> = true;
    expect(proxy.build().at(-1)).to.deep.equal({
      stage: "constant",
      options: undefined,
      args: [25],
    });
    expect(widened).to.equal(true);
  });

  it("Records a record operand of eq on a record field", () => {
    expect(
      row.key("address").eq({ street: "Main" }).build().at(-1),
    ).to.deep.equal({
      stage: "eq",
      options: undefined,
      args: [{ street: "Main" }],
    });
  });

  it("Records an interface-typed record operand of eq", () => {
    const address: Address = { street: "Main" };
    const located = ValueProxy.arg<{ address: Address }>(2);
    expect(located.key("address").eq(address).build().at(-1)).to.deep.equal({
      stage: "eq",
      options: undefined,
      args: [address],
    });
  });

  it("Records a null operand of default on a nullable date", () => {
    expect(row.key("bornAt").default(null).build().at(-1)).to.deep.equal({
      stage: "default",
      options: undefined,
      args: [null],
    });
  });

  it("Takes a value of unknown type in the list of a proxy typed any", () => {
    const listed = new Map<string, unknown>([["k", "a"]]).get("k");
    const list = ValueProxy.arg<any>(4);
    expect(list.includes(listed).build().at(-1)).to.deep.equal({
      stage: "arr_includes",
      options: undefined,
      args: ["a"],
    });
  });

  it("Takes a recursive union of values as a default", () => {
    const fallback: Field | undefined = ["a", { when: new Date(0) }];
    expect(row.key("name").default(fallback).build().at(-1)).to.deep.equal({
      stage: "default",
      options: undefined,
      args: [fallback],
    });
  });

  it("Passes the entry of a record read by a text key to a proxy of an object", () => {
    const entries = ValueProxy.arg<Record<string, { count: number }>>(1);
    const id: string = "visits";
    expect(lastStageOf(entries.key(id))).to.deep.equal({
      stage: "obj_index",
      options: undefined,
      args: [id, undefined],
    });
  });

  it("Records an aggregate of the rows as the operand of a comparison or of arithmetic", () => {
    const age = row.key("age");
    const average = people.avg("age");
    const recorded = {
      cmp_gt: age.gt(average),
      cmp_ge: age.ge(average),
      cmp_lt: age.lt(average),
      cmp_le: age.le(average),
      add: age.add(average),
      mul: age.mul(average),
      div: age.div(average),
    };
    for (const [stage, proxy] of Object.entries(recorded)) {
      expect(proxy.build().at(-1)).to.deep.equal({
        stage,
        options: undefined,
        args: [average],
      });
    }
  });

  it("Refuses a comparison with a datum of another type", () => {
    type GtOf<T> = Parameters<ValueProxy<T>["gt"]>[0];
    const takes: [
      Same<[Datum<string>] extends [GtOf<number>] ? true : false, false>,
      Same<[Datum<number>] extends [GtOf<number>] ? true : false, true>,
      Same<
        [Datum<number>] extends [GtOf<number | undefined>] ? true : false,
        true
      >,
    ] = [true, true, true];
    expect(takes).to.have.length(3);
  });

  it("Refuses a plain operand of a type no stage records", () => {
    type EqOf<T> = Parameters<ValueProxy<T>["eq"]>[0];
    const takes: [
      Same<[bigint] extends [EqOf<bigint>] ? true : false, false>,
      Same<[symbol] extends [EqOf<symbol>] ? true : false, false>,
      Same<[string] extends [EqOf<string>] ? true : false, true>,
    ] = [true, true, true];
    const age = row.key("age");
    expect(age.eq(age).build().at(-1)?.args).to.deep.equal([age]);
    expect(takes).to.have.length(3);
  });
});

describe("Mapped values", () => {
  it("Types a mapped record as the values its proxies read, declared with an interface or not", () => {
    interface Summary {
      label: ValueProxy<string>;
      bornAt: Date;
      nested: { ages: readonly ValueProxy<number>[] };
    }
    type Read = {
      label: string;
      bornAt: Date;
      nested: { ages: readonly number[] };
    };
    const summaries = people.map((person): Summary => ({
      label: person.key("name"),
      bornAt: new Date(0),
      nested: { ages: [person.key("age")] },
    }));
    const read: Same<typeof summaries, Stream<Read>> = true;
    expect(summaries.build().at(-1)?.stage).to.equal("map");
    expect(read).to.equal(true);
  });
});

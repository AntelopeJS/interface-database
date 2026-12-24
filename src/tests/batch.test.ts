import { expect } from "chai";
import { Schema, WriteObservers, type WriteEvent } from "..";
import "../batch";
import { rejectionOf } from "./helpers/rejection";
import type { Exact } from "./helpers/same-type";

interface Account {
  _id?: string;
  balance: number;
}

const schemaId = "test-batch";
const definition = {
  accounts: { fields: { balance: "number" }, indexes: {} },
};
const schema = new Schema<{ accounts: Account }>(schemaId, definition);
const bank = schema.instance("bank");
const accounts = bank.table("accounts");

const isTypedByQuery: Exact<
  Awaited<ReturnType<typeof transfer.run>>,
  [string[], number, Account[]]
> = true;

const transfer = bank.batch([
  accounts.insert({ balance: 1 }),
  accounts.get("a").update({ balance: 2 }),
  accounts.orderBy("balance"),
]);

describe("Batch", () => {
  before(async () => {
    await schema.createInstance("bank").run();
  });

  beforeEach(async () => {
    await accounts.delete().run();
    await accounts.insert({ _id: "taken", balance: 10 }).run();
  });

  after(async () => {
    await schema.destroyInstance("bank").run();
  });

  it("stores nothing and tells no observer when a query in the middle fails, on a database that refuses batches too", async () => {
    const seen: WriteEvent[] = [];
    const record = (event: WriteEvent) => {
      if (event.schema === schemaId) {
        seen.push(event);
      }
    };
    WriteObservers.register(record);

    await rejectionOf(
      bank
        .batch([
          accounts.insert({ _id: "before", balance: 1 }),
          accounts.get("taken").update({ balance: 0 }),
          accounts.insert({ _id: "taken", balance: 2 }),
          accounts.insert({ _id: "after", balance: 3 }),
        ])
        .run(),
      Error,
    );
    WriteObservers.unregister(record);

    const rows = await accounts.run();
    expect(rows.map(({ _id, balance }) => [_id, balance])).to.deep.equal([
      ["taken", 10],
    ]);
    expect(seen).to.deep.equal([]);
  });

  it("types its result as the results of its queries, in their order", () => {
    expect(isTypedByQuery).to.equal(true);
  });

  it("refuses a query of another instance, another schema or no table as it is built", () => {
    const elsewhere = schema.instance("other").table("accounts");
    const otherSchema = new Schema<{ accounts: Account }>(
      `${schemaId}-other`,
      definition,
    );
    const refused = [
      elsewhere.delete(),
      otherSchema.instance("bank").table("accounts").delete(),
      schema.destroyInstance("bank"),
      bank.batch([]),
    ];

    for (const query of refused) {
      expect(() => bank.batch([accounts.delete(), query])).to.throw(
        TypeError,
        "Query 2 of the batch must read or write a table of the batch's own schema instance",
      );
    }
  });

  it("refuses a change feed as it is built, and to be read as a cursor", () => {
    expect(() => bank.batch([accounts.changes()])).to.throw(
      TypeError,
      "Query 1 of the batch is a change feed",
    );
    expect(() => transfer.cursor()).to.throw(TypeError, "cursor");
  });
});

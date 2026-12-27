import { expect } from "chai";
import * as Database from "..";

import { rejectionOf } from "./helpers/rejection";
import { BindStubbedModule } from "./helpers/stubbed-module";

const schemaId = "test-index-readiness";
const definition = {
  items: { fields: { tag: "string" }, indexes: { tag: {} } },
};

describe("Index readiness", () => {
  it("tells a database module the whole schema apart from its default instance", () => {
    const schema = new Database.Schema(schemaId, definition);
    const wait = { stage: "waitForIndexes", options: undefined, args: [] };

    expect(schema.waitForIndexes().build()).to.deep.equal([
      { stage: "schema", options: { id: schemaId }, args: [] },
      wait,
    ]);
    expect(schema.instance().waitForIndexes().build()).to.deep.equal([
      { stage: "schema", options: { id: schemaId }, args: [] },
      { stage: "instance", options: { id: undefined }, args: [] },
      wait,
    ]);
  });

  it("binds a module released before it, and rejects with its refusal instead of resolving or waiting forever", async () => {
    const { Schema } = BindStubbedModule((stages) =>
      Promise.reject(new Error(`Unknown stage '${stages.at(-1)?.stage}'`)),
    );
    const schema = new Schema(schemaId, definition);

    for (const query of [
      schema.waitForIndexes(),
      schema.instance("t1").waitForIndexes(),
    ]) {
      const refusal = await rejectionOf(query.run(), Error);
      expect(refusal.message).to.equal("Unknown stage 'waitForIndexes'");
    }
  });
});

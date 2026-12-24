import path from "node:path";
import { ImplementInterface } from "@antelopejs/interface-core";
import { expect } from "chai";
import * as Database from "..";
import type { QueryStage } from "../staged-query";

import { CreateOtherInstance } from "./helpers/other-instance";
import { rejectionOf } from "./helpers/rejection";

type DatabaseModule = typeof Database;

const schemaId = "test-index-readiness";
const definition = {
  items: { fields: { tag: "string" }, indexes: { tag: {} } },
};

const buildFolder = path.resolve(__dirname, "..");
const otherInstance = CreateOtherInstance([buildFolder]);

function loadOther(file: string) {
  return otherInstance(path.join(buildFolder, file));
}

function isDatabaseModule(
  candidate: Partial<DatabaseModule>,
): candidate is DatabaseModule {
  return Object.keys(Database).every((name) => Object.hasOwn(candidate, name));
}

function BindReleasedModule(): DatabaseModule {
  ImplementInterface(loadOther("query.js"), {
    RunQuery: (stages: QueryStage[]) =>
      Promise.reject(new Error(`Unknown stage '${stages.at(-1)?.stage}'`)),
    ReadCursor: () => [],
    CloseCursor: () => undefined,
  });
  ImplementInterface(loadOther("schema.js"), {
    Schemas: { register: () => undefined, unregister: () => undefined },
  });
  const other = loadOther("index.js");
  if (!isDatabaseModule(other)) {
    throw new Error("The other instance does not expose the database exports");
  }
  return other;
}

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
    const { Schema } = BindReleasedModule();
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

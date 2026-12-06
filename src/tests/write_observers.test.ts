import { expect } from "chai";
import { randomUUID } from "node:crypto";
import { Schema, WriteObservers, type WriteEvent } from "..";
import { rejectionOf } from "./helpers/rejection";

interface Note {
  _id?: string;
  body?: string;
  tag?: string;
  revision?: string;
}

const schemaId = "test-write-observers";
const schema = new Schema<{ notes: Note }>(schemaId, {
  notes: { fields: { body: "string", tag: "string" }, indexes: {} },
});
const notes = schema.instance("default").table("notes");

const events: WriteEvent[] = [];

function Record(event: WriteEvent) {
  if (event.schema === schemaId) {
    events.push(event);
  }
}

function Written(
  operation: WriteEvent["operation"],
  ids: WriteEvent["ids"],
  fields: WriteEvent["fields"],
): WriteEvent {
  return {
    schema: schemaId,
    instance: "default",
    table: "notes",
    operation,
    ids,
    fields,
  };
}

async function Insert(note: Note) {
  const [key] = await notes.insert(note).run();
  events.length = 0;
  return key;
}

function ObserveWrites() {
  before(async () => {
    await schema.createInstance("default").run();
    WriteObservers.register(Record);
  });

  beforeEach(async () => {
    await notes.delete().run();
    events.length = 0;
  });

  after(async () => {
    WriteObservers.unregister(Record);
    await schema.destroyInstance("default").run();
  });
}

describe("Write observers on a write", () => {
  ObserveWrites();

  it("sees an insert once, with every key the driver returned and the fields of every document that hold a value", async () => {
    const keys = await notes
      .insert([
        { body: "first", revision: undefined },
        { body: "second", tag: "draft" },
      ])
      .run();

    expect(events).to.deep.equal([Written("insert", keys, ["body", "tag"])]);
  });

  it("sees an insert with a conflict option as an upsert, since it may overwrite a row", async () => {
    const key = await Insert({ _id: randomUUID(), body: "before" });

    await notes
      .insert({ _id: key, body: "after" }, { conflict: "update" })
      .run();

    expect(events).to.deep.equal([Written("upsert", [key], ["_id", "body"])]);
  });

  it("sees an update by document on one key with that key and the fields it sets", async () => {
    const key = await Insert({ body: "before", tag: "draft" });

    await notes.get(key).update({ body: "after" }).run();

    expect(events).to.deep.equal([Written("update", [key], ["body"])]);
  });

  it("sees an update by function with the fields of the object it returns", async () => {
    const key = await Insert({ body: "draft" });

    await notes
      .get(key)
      .update((note) => ({ body: note.key("body").add("-done") }))
      .run();

    expect(events).to.deep.equal([Written("update", [key], ["body"])]);
  });

  it("sees an update by function that returns a computed value without fields", async () => {
    const key = await Insert({ body: "draft" });

    await notes
      .get(key)
      .update((note) => note.merge({ tag: "final" }))
      .run();

    expect(events).to.deep.equal([Written("update", [key], undefined)]);
  });

  it("sees an update of a getAll() selection without ids, since only the database knows which keys matched", async () => {
    const key = await Insert({ body: "one" });

    await notes.getAll([key]).update({ tag: "final" }).run();

    expect(events).to.deep.equal([Written("update", undefined, ["tag"])]);
  });

  it("sees a delete of the whole table without ids", async () => {
    await Insert({ body: "one" });

    await notes.delete().run();

    expect(events).to.deep.equal([Written("delete", undefined, [])]);
  });

  it("sees an update of a filtered selection without ids, since the query names no row", async () => {
    await Insert({ body: "one", tag: "draft" });

    await notes
      .filter((note) => note.key("tag").eq("draft"))
      .update({ tag: "final" })
      .run();

    expect(events).to.deep.equal([Written("update", undefined, ["tag"])]);
  });

  it("sees a replace with the key and the fields of the replacement", async () => {
    const key = await Insert({ body: "before", tag: "draft" });

    await notes.get(key).replace({ _id: key, body: "after" }).run();

    expect(events).to.deep.equal([Written("replace", [key], ["_id", "body"])]);
  });

  it("sees a delete with the key and no field", async () => {
    const key = await Insert({ body: "gone" });

    await notes.get(key).delete().run();

    expect(events).to.deep.equal([Written("delete", [key], [])]);
  });

  it("sees an applied atomic update as an update of its patch and revision field", async () => {
    const key = await Insert({ _id: randomUUID(), revision: "r1" });

    const outcome = await notes
      .atomicMutation(key, {
        type: "update",
        revisionField: "revision",
        expectedRevision: "r1",
        nextRevision: "r2",
        patch: { body: "patched" },
      })
      .run();

    expect(outcome).to.equal("applied");
    expect(events).to.deep.equal([
      Written("update", [key], ["body", "revision"]),
    ]);
  });

  it("sees an applied atomic delete as a delete of its key", async () => {
    const key = await Insert({ _id: randomUUID(), revision: "r1" });

    const outcome = await notes
      .atomicMutation(key, {
        type: "delete",
        revisionField: "revision",
        expectedRevision: "r1",
      })
      .run();

    expect(outcome).to.equal("applied");
    expect(events).to.deep.equal([Written("delete", [key], [])]);
  });
});

describe("Write observers on no write", () => {
  ObserveWrites();

  it("is not called for an atomic mutation that was not applied", async () => {
    const key = await Insert({ _id: randomUUID(), revision: "r1" });

    const outcome = await notes
      .atomicMutation(key, {
        type: "delete",
        revisionField: "revision",
        expectedRevision: "stale",
      })
      .run();

    expect(outcome).to.equal("not-applied");
    expect(events).to.deep.equal([]);
  });

  it("is not called for a read", async () => {
    const key = await Insert({ body: "kept" });

    await notes.get(key).run();
    await notes.count().run();

    expect(events).to.deep.equal([]);
  });

  it("is not called for a write that wrote no row", async () => {
    await notes.get(randomUUID()).update({ body: "none" }).run();
    await notes.get(randomUUID()).delete().run();

    expect(events).to.deep.equal([]);
  });

  it("is not called for a write the database rejects", async () => {
    const key = await Insert({ _id: randomUUID() });

    await rejectionOf(notes.insert({ _id: key }).run(), Error);

    expect(events).to.deep.equal([]);
  });
});

import { expect } from "chai";
import { randomUUID } from "node:crypto";
import {
  readRowsBeforeWrites,
  Schema,
  WriteObservers,
  type WriteEvent,
} from "..";
import { rejectionOf } from "./helpers/rejection";
import { BindStubbedModule } from "./helpers/stubbed-module";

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

describe("Write observers on a write that clears a field", () => {
  ObserveWrites();

  it("sees an update that clears one field and sets another with both fields", async () => {
    const key = await Insert({ body: "before", tag: "draft" });

    await notes.get(key).update({ body: "after", tag: undefined }).run();

    expect(events).to.deep.equal([Written("update", [key], ["body", "tag"])]);
  });

  it("sees an update by function with a field its object clears", async () => {
    const key = await Insert({ body: "draft", tag: "draft" });

    await notes
      .get(key)
      .update(() => ({ tag: undefined }))
      .run();

    expect(events).to.deep.equal([Written("update", [key], ["tag"])]);
  });

  it("sees a replace with a field the replacement clears", async () => {
    const key = await Insert({ body: "before", tag: "draft" });

    await notes.get(key).replace({ _id: key, tag: undefined }).run();

    expect(events).to.deep.equal([Written("replace", [key], ["_id", "tag"])]);
  });

  it("sees an upsert with a field it clears, unlike a plain insert", async () => {
    const key = await Insert({ _id: randomUUID(), tag: "draft" });

    await notes
      .insert({ _id: key, tag: undefined }, { conflict: "update" })
      .run();

    expect(events).to.deep.equal([Written("upsert", [key], ["_id", "tag"])]);
  });
});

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

const beforeSchemaId = "test-write-observers-before";
const beforeSchema = new Schema<{ notes: Note; memos: Note }>(beforeSchemaId, {
  notes: { fields: { body: "string", tag: "string" }, indexes: {} },
  memos: { fields: { body: "string", tag: "string" }, indexes: {} },
});
const registered = beforeSchema.instance("default").table("notes");
const memos = beforeSchema.instance("default").table("memos");

const beforeEvents: WriteEvent[] = [];

function RecordBefore(event: WriteEvent) {
  if (event.schema === beforeSchemaId) {
    beforeEvents.push(event);
  }
}

async function InsertInto(table: typeof registered, note: Note) {
  const [key] = await table.insert(note).run();
  beforeEvents.length = 0;
  return key;
}

function ObserveBefore() {
  before(async () => {
    await beforeSchema.createInstance("default").run();
    WriteObservers.register(RecordBefore);
  });

  beforeEach(async () => {
    await registered.delete().run();
    await memos.delete().run();
    beforeEvents.length = 0;
  });

  after(async () => {
    WriteObservers.unregister(RecordBefore);
    await beforeSchema.destroyInstance("default").run();
  });
}

describe("Write observers on a table that opted in to the rows before a write", () => {
  let withdraw: () => void;
  ObserveBefore();

  before(() => {
    withdraw = readRowsBeforeWrites(beforeSchemaId, "notes");
  });

  after(() => {
    withdraw();
  });

  it("sees the stored row an update by document on one key changed", async () => {
    const key = await InsertInto(registered, { body: "old", tag: "draft" });
    const stored = await registered.get(key).run();

    await registered.get(key).update({ body: "new" }).run();

    expect(beforeEvents).to.have.length(1);
    expect(beforeEvents[0].before).to.deep.equal([stored]);
    expect(beforeEvents[0].before?.[0]).to.include({ body: "old" });
  });

  it("sees the stored row a replace on one key overwrote", async () => {
    const key = await InsertInto(registered, { body: "old", tag: "draft" });
    const stored = await registered.get(key).run();

    await registered.get(key).replace({ _id: key, body: "new" }).run();

    expect(beforeEvents[0].before).to.deep.equal([stored]);
  });

  it("sees the stored row a delete on one key removed", async () => {
    const key = await InsertInto(registered, { body: "gone", tag: "draft" });
    const stored = await registered.get(key).run();

    await registered.get(key).delete().run();

    expect(beforeEvents[0].before).to.deep.equal([stored]);
  });

  it("sees the stored row an applied atomic update changed", async () => {
    const key = await InsertInto(registered, {
      _id: randomUUID(),
      body: "old",
      revision: "r1",
    });
    const stored = await registered.get(key).run();

    const outcome = await registered
      .atomicMutation(key, {
        type: "update",
        revisionField: "revision",
        expectedRevision: "r1",
        nextRevision: "r2",
        patch: { body: "new" },
      })
      .run();

    expect(outcome).to.equal("applied");
    expect(beforeEvents[0].before).to.deep.equal([stored]);
  });

  it("sees the stored row an applied atomic delete removed", async () => {
    const key = await InsertInto(registered, {
      _id: randomUUID(),
      body: "gone",
      revision: "r1",
    });
    const stored = await registered.get(key).run();

    const outcome = await registered
      .atomicMutation(key, {
        type: "delete",
        revisionField: "revision",
        expectedRevision: "r1",
      })
      .run();

    expect(outcome).to.equal("applied");
    expect(beforeEvents[0].before).to.deep.equal([stored]);
  });

  it("sees no before key for an insert, an upsert, or a write on filter() or getAll()", async () => {
    const key = randomUUID();
    await registered.insert({ _id: key, body: "one", tag: "draft" }).run();
    await registered
      .insert({ _id: key, body: "two" }, { conflict: "update" })
      .run();
    await registered
      .filter((note) => note.key("tag").eq("draft"))
      .update({ tag: "final" })
      .run();
    await registered.getAll([key]).update({ tag: "last" }).run();

    expect(beforeEvents.map((event) => event.operation)).to.deep.equal([
      "insert",
      "upsert",
      "update",
      "update",
    ]);
    for (const event of beforeEvents) {
      expect(event).to.not.have.property("before");
    }
  });

  it("sees no before key for a write on another table of the schema", async () => {
    const key = await InsertInto(memos, { body: "old" });

    await memos.get(key).update({ body: "new" }).run();

    expect(beforeEvents).to.have.length(1);
    expect(beforeEvents[0]).to.not.have.property("before");
  });
});

describe("Write observers on a row that did not exist before the write", () => {
  for (const missing of [null, undefined]) {
    it(`sees no row before the write when the driver answers ${missing} for it`, async () => {
      const other = BindStubbedModule((stages) =>
        Promise.resolve(stages.at(-1)?.stage === "get" ? missing : 1),
      );
      const seen: WriteEvent[] = [];
      other.WriteObservers.register((event) => seen.push(event));
      other.readRowsBeforeWrites(beforeSchemaId, "notes");
      const table = new other.Schema<{ notes: Note }>(beforeSchemaId, {
        notes: { fields: { body: "string" }, indexes: {} },
      })
        .instance("default")
        .table("notes");

      await table.get("late").update({ body: "new" }).run();

      expect(seen.map((event) => event.before)).to.deep.equal([[]]);
    });
  }
});

describe("Write observers on a table opted in more than once", () => {
  ObserveBefore();

  async function UpdateMemo() {
    const key = await InsertInto(memos, { body: "old" });
    await memos.get(key).update({ body: "new" }).run();
    return beforeEvents[0];
  }

  it("keeps the rows before a write until every registration is withdrawn, and a withdrawal counts once", async () => {
    const withdrawFirst = readRowsBeforeWrites(beforeSchemaId, "memos");
    const withdrawSecond = readRowsBeforeWrites(beforeSchemaId, "memos");
    try {
      withdrawFirst();
      expect((await UpdateMemo()).before).to.have.length(1);

      withdrawFirst();
      expect((await UpdateMemo()).before).to.have.length(1);

      withdrawSecond();
      expect(await UpdateMemo()).to.not.have.property("before");
    } finally {
      withdrawFirst();
      withdrawSecond();
    }
  });
});

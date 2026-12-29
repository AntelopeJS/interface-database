import { expect } from "chai";
import { Schema } from "..";

interface Note {
  _id?: string;
  body?: string;
  stage?: string;
  args?: unknown[];
}

const noteSchema = new Schema<{ notes: Note }>("test-update-document", {
  notes: {
    fields: { body: "string", stage: "string", args: "any" },
    indexes: {},
  },
});
const notes = noteSchema.instance("default").table("notes");

describe("Update result", () => {
  before(async () => {
    await noteSchema.createInstance("default").run();
    await notes.delete().run();
  });

  after(async () => {
    await notes.delete().run();
    await noteSchema.destroyInstance("default").run();
  });

  it("writes a document holding stage func and an args pair as a document", async () => {
    const document = { stage: "func", args: [[1, 2], "x"] };
    const [key] = await notes.insert([{ body: "before" }]).run();

    const modified = await notes.get(key).update(document).run();

    expect(modified).to.equal(1);
    expect(await notes.get(key).run()).to.deep.include(document);
  });

  it("writes the value a function of the row computes", async () => {
    const [key] = await notes.insert([{ body: "draft" }]).run();

    const modified = await notes
      .get(key)
      .update((note) => ({ body: note.key("body").add("-done") }))
      .run();

    expect(modified).to.equal(1);
    expect(await notes.get(key).run()).to.deep.include({
      body: "draft-done",
    });
  });

  const clears = {
    "an update by document": (_id: string) =>
      notes.get(_id).update({ body: undefined }).run(),
    "an update by function": (_id: string) =>
      notes
        .get(_id)
        .update(() => ({ body: undefined }))
        .run(),
    'an insert with conflict "update"': (_id: string) =>
      notes.insert({ _id, body: undefined }, { conflict: "update" }).run(),
  };
  for (const [write, clear] of Object.entries(clears)) {
    it(`clears a field that ${write} sets to undefined, unlike a driver that keeps the stored value`, async () => {
      const [key] = await notes.insert([{ body: "old", stage: "kept" }]).run();

      await clear(key);

      const note = await notes.get(key).run();
      expect(note).to.include({ stage: "kept" });
      expect(note?.body ?? null).to.equal(null);
    });
  }

  it("writes null for an undefined list element, unlike a driver that drops it and shifts the rest", async () => {
    const [key] = await notes.insert([{ args: [1, undefined, 2] }]).run();

    expect(await notes.get(key).run()).to.deep.include({ args: [1, null, 2] });
  });
});

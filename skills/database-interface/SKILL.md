---
name: database-interface
description: Provides AQL (Antelope Query Language), the database-agnostic, chainable, type-safe query builder of AntelopeJS - schemas, tables, CRUD, filtering, joins, aggregation, and change feeds that run identically on any backend module implementing the interface. Use when code imports "@antelopejs/interface-database" (or its /schema, /selection, /stream, /datum, /query, /valueproxy, /common subpaths), when the task mentions AQL, Schema, SchemaInstance, Table, Selection, SingleSelection, Stream, Datum, ValueProxy, or CROSS_INSTANCE, or when asked to define an AQL schema, query/insert/update/delete documents, or subscribe to change feeds in an AntelopeJS module. Not for declaring decorator-based table or model classes (RegisterTable, Field, Index, Fixture, Encrypted, Hashed, BasicDataModel); use database-decorators-interface for that. AQL queries on their tables stay here.
category: antelopejs-interface
tags: [antelopejs, database, query, schema, aql]
---

# Database interface (AQL)

AQL is a lazy, chainable query builder. Every class here (`Schema`, `Table`, `Selection`, `Stream`, `Datum`, `ValueProxy`) is a consumer-side staged object: chaining records stages, nothing touches the database. Apart from schema registration (done once by the `Schema` constructor), the only proxy crossings are execution (`.run()` / `.cursor()` / `for await`), which ships the staged query to whatever loaded module implements this interface (e.g. `@antelopejs/mongodb`). Consumers never call `ImplementInterface` for this interface — providing it is the job of database driver modules.

## Imports

```ts
// Root re-exports everything most consumers need:
import {
  Schema,
  SchemaInstance,
  SchemaDefinition,
  Table,
  Selection,
  SingleSelection,
  Stream,
  Datum,
  Query,
  ValueProxy,
  ValueProxyOrValue,
  InstanceId,
  CROSS_INSTANCE,
  IsQuery,
  IsDatum,
  IsStream,
  IsValueProxy,
} from "@antelopejs/interface-database";
// Types only available via subpath (not re-exported at root):
import {
  TableDefinition,
  IndexDefinition,
  FieldType,
} from "@antelopejs/interface-database/schema";
import {
  Changes,
  DeepPartial,
  InsertOptions,
  Value,
  ExtractType,
} from "@antelopejs/interface-database/common";
// Each root symbol is also importable from its own subpath (/schema, /selection, /stream, /datum, /query, /valueproxy) — equivalent alternatives, do not combine with the root import for the same symbol.
```

Add `@antelopejs/interface-database` to the module's `dependencies`; `@antelopejs/interface-core` is a peer dependency.

## Minimal consumption example

```ts
import { Schema } from "@antelopejs/interface-database";

interface Novel {
  _id?: string;
  title: string;
  pageCount: number;
  available: boolean;
}

// Registers the schema with the provider. The generic maps table names to row types.
const schema = new Schema<{ novels: Novel }>("library", {
  novels: {
    fields: { title: "string", pageCount: "number", available: "boolean" },
    indexes: { pageCount: {}, available: {} },
  },
});

const novels = schema.instance().table("novels"); // default instance

const ids = await novels
  .insert({
    title: "The Glass Meridian",
    pageCount: 412,
    available: true,
  })
  .run(); // string[] of inserted ids
const longNovels = await novels
  .filter((n) => n.key("pageCount").ge(300).and(n.key("available")))
  .orderBy("pageCount", "desc")
  .run(); // run() executes: Novel[]
await novels.get(ids[0]).update({ available: false }).run(); // number of modified docs
for await (const change of novels.changes()) {
  // change feed via async iteration
  console.log(change.changeType, change.newValue); // "added" | "removed" | "modified"
}
```

## Gotchas

- **Lazy everywhere.** No chain call executes anything. Execution happens only via `.run()` or async iteration (`for await` / `.cursor()`). Writes execute only via `.run()`: iterating an `insert`, `update`, `replace` or `delete` rejects and writes nothing. A `Query` is not a promise: `await query` without `.run()` returns the query and executes nothing. This includes `Schema.createInstance()` / `destroyInstance()` / `listInstances()` — they return `Query` objects and do nothing until run.
- **Callbacks receive `ValueProxy`, not values.** Functions passed to `filter`, `map`, `do`, `update(fn)`, `join`, `group` are recorded, then replayed by the backend. Only `ValueProxy` methods (`key`, `eq`, `ne`, `gt/ge/lt/le`, `and/or/not`, `add/sub/mul/div`, string/date/array/object helpers, `ValueProxy.constant`) become part of the query — plain JS (`if`, `===`, `Math.*`, template strings) does not travel. Exception: `group`'s mapper receives a staged `Stream` (the group's documents) as its first parameter and a `ValueProxy` (the index value) second — staged `Stream` methods also travel.
- **Staged objects are immutable.** Each chained call returns a new object; a prefix like `novels.getAll(true, "available")` can be safely reused for several derived queries.
- **A recorded `update` stage says how it was given.** For code on `@antelopejs/interface-database/staged-query`, `options.by` is `"function"` for a function of the row and `"document"` for a document. `UpdatesByFunction(stage)` checks it and narrows `args[0]` to `Func` (else `WriteDocument`); `Func` and `UpdatesByFunction` are exported from that subpath.
- A provider module must be loaded in the project or startup fails with unresolved interface dependencies; queries themselves need no defensive "is the DB ready" checks (calls queue until the provider attaches).
- `Schema` ids are persistent: changing an id leaves previous data inaccessible. `Schema.get(id)` retrieves a previously constructed schema, untyped: it takes no type arguments, and its tables hold `any` documents. Query typed tables through the schema object you constructed. `instance()` with no argument is the default instance; pass `CROSS_INSTANCE` to query across all instances. Indexes are optimized for per-instance queries; set `crossInstance: true` on the indexes that `CROSS_INSTANCE` queries use (performance only, results are unchanged).
- **Queries may run before the indexes exist.** A provider may build them in the background. `await schema.waitForIndexes().run()`, or `schema.instance(id).waitForIndexes().run()` for one instance, resolves once they are built. It rejects when a build fails, and on a provider released before the call existed.
- Field types are string tokens (`"string"`, `"number"`, `"boolean"`, `"date"`, `"string[]"`, nested object literals) or a single io-ts codec at the field root — codecs are not mixed inside string-tree records.
- **Recognize query kinds with `IsStream`/`IsDatum`/`IsQuery`/`IsValueProxy`, not `instanceof`,** when the object may come from another module. Each provider binding has its own copy of the classes, so `instanceof` is false for a query built by a module bound to another database; the predicates are not. `CROSS_INSTANCE` is the same value in every copy.
- Range semantics: `Table.between(index, low, high)` and `ValueProxy.during(left, right)` exclude the upper bound. `during` also takes bounds as milliseconds since the UNIX epoch.
- `insert` accepts one document or an array, with `{ conflict: "update" | "replace" }` as options; it resolves to the inserted ids.
- A written document (`insert`, `update`, `replace`) holds `WriteValue`s only: text, numbers, booleans, `null`, `Date`s, lists and nested documents. A field typed `unknown` takes a `WriteValue`, a field typed `any` takes anything; `bigint` and `symbol` do not compile. A field set to `undefined` is cleared, in an `update` too, and reads back as `null` or missing: leave the field out to keep its stored value.
- An operand a stage records (`ValueProxy.constant`, `eq`, `ne`, `default`, `gt/ge/lt/le`, `includes`, `merge`) holds a `QueryValue`: a proxy or query, text, numbers, booleans, `null`, `Date`s, lists and records of those. `bigint`, `symbol` and functions do not compile; `constant`, `default`, `sub`, `merge` and the default of `key` also refuse a record declared with `interface` (no implicit index signature), so declare it with `type`.
- A write that would duplicate the key of a unique index (`_id`, or an index declared `unique: true`, unique per instance) throws `DuplicateKeyError` (`index`, `fields`); test it with `IsDuplicateKeyError(error)`, not `instanceof`.
- `schema.instance(id).batch([q1, q2]).run()` applies all its queries or none and resolves to their results in order. It needs `import "@antelopejs/interface-database/batch"` once. Every query is built before the first runs, so a later write cannot use an earlier read: read first, then guard the batch with an `atomicMutation`, which fails the whole batch when it is not `applied`. A database without multi-record transactions rejects the batch and stores nothing.
- `cast<U>()` on `Datum`/`Stream`/`ValueProxy` returns a new object with the same stages and another TypeScript type — no runtime conversion, no stage recorded.
- `update` overloads: pass a plain `DeepPartial<T>` for static values, or a `(val: ValueProxy<T>) => ...` function for computed updates.

## Deeper reference

Full reference lives in the shipped `.d.ts` files (`dist/`) and in this package's `docs/` tree — `1.query_types` (Table, Selection, SingleSelection, Stream, Feed, Query, Datum, ValueProxy), `2.operations` (schema management, table operations, CRUD, indexes, filtering, lookup), `3.results.md` (write results, write observers, change events, schema/table/index definitions). Do not duplicate those here.

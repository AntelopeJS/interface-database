# Changelog

## v0.5.0

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.4.8...v0.5.0)

### ⚠️ Upgrade notes

- `min(field)` and `max(field)` now return `Datum<NonNullable<T[field]>>`, and `min()` and `max()` without a field return `Datum<NonNullable<T>>`: a date field gives a `Date`, a text field a `string`. Code that passes a generic or non-number field and expects `Datum<number>` no longer compiles. Add `.cast<number>()`, or use the type of the field.
- `lookup()` on a key typed as an optional, nullable or readonly list now types its result as a list of documents, as the database answers. Code that compiled only because it was typed as one document no longer compiles.
- The result types of `map`, `merge`, `group`, `do`, the joins and `update` by function now read inside every list and object, so a mapper that returns an `interface`-typed record gives its values, not `ValueProxy`. A type that contains itself through a `readonly` tuple, such as `type Op = string | readonly [string, Op]`, now fails there as too deep, where 0.4.8 compiled.
- `cursor.throw(e)` now ends the cursor and rejects with `e`. It used to resolve as `{ done: true }`.
- `instance.batch([...]).run()`, from `@antelopejs/interface-database/batch`, applies several queries of one instance all or none. `@antelopejs/postgres` 0.5.0, `@antelopejs/sql` 0.3.0 and `@antelopejs/mongodb` 1.11.0 do not run it yet: they refuse the batch and store nothing.

### 🚀 Enhancements

- **batch:** Apply several queries of an instance all or none ([#169](https://github.com/AntelopeJS/interface-database/pull/169))

### 🩹 Fixes

- **query:** Reject cursor.throw(), keep empty before rows and correct lookup types ([#176](https://github.com/AntelopeJS/interface-database/pull/176))
- **types:** Type min() and max() with the type of their field ([#177](https://github.com/AntelopeJS/interface-database/pull/177))
- **types:** Let ExtractType read a list type that contains itself ([#180](https://github.com/AntelopeJS/interface-database/pull/180))

### 📦 Build

- Compile and typecheck with TypeScript 7 ([#178](https://github.com/AntelopeJS/interface-database/pull/178))

### 🏡 Chore

- **deps:** Update antelopejs packages ([#175](https://github.com/AntelopeJS/interface-database/pull/175))

### ✅ Tests

- Drop tests that cannot fail or repeat another ([#179](https://github.com/AntelopeJS/interface-database/pull/179))

#### ⚠️ Breaking Changes

- **types:** Type min() and max() with the type of their field ([#177](https://github.com/AntelopeJS/interface-database/pull/177))

### ❤️ Contributors

- Antony Rizzitelli

## v0.4.8

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.4.7...v0.4.8)

### 🩹 Fixes

- **query:** Let comparisons and arithmetic take an aggregate of the group's rows ([#168](https://github.com/AntelopeJS/interface-database/pull/168))

### 📖 Documentation

- **changelog:** Upgrade notes of interface-database 0.4.7 ([#173](https://github.com/AntelopeJS/interface-database/pull/173))
- **results:** Merge the six results pages into one ([#171](https://github.com/AntelopeJS/interface-database/pull/171))

### 🏡 Chore

- **deps:** Update antelopejs packages ([#174](https://github.com/AntelopeJS/interface-database/pull/174))

### ❤️ Contributors

- Antony Rizzitelli

## v0.4.7

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.4.6...v0.4.7)

### Upgrade notes

- `schema.waitForIndexes().run()` waits until the indexes of a schema are built, and `schema.instance(id).waitForIndexes().run()` waits for those of one instance ([#167](https://github.com/AntelopeJS/interface-database/pull/167)). `@antelopejs/postgres` 0.4.14 and `@antelopejs/mongodb` 1.9.5 answer it. Earlier versions of both reject it, and so do `@antelopejs/mysql` 0.2.14 and `@antelopejs/rethinkdb` 1.10.13. If your module can run without the indexes, catch the rejection and log it.
- Database modules must implement the `waitForIndexes` stage: resolve once every declared index is built, and reject when a build fails or stops. Existing queries keep their behavior.

### 🚀 Enhancements

- **schema:** Add waitForIndexes to await the index builds of a schema ([#167](https://github.com/AntelopeJS/interface-database/pull/167))

### 🏡 Chore

- **deps:** Update antelopejs packages ([#151](https://github.com/AntelopeJS/interface-database/pull/151))
- **deps:** Update dependency @antelopejs/tooling-configs to ~0.11.0 ([#152](https://github.com/AntelopeJS/interface-database/pull/152))
- **deps:** Update dependency @antelopejs/core to v1.25.5 ([#153](https://github.com/AntelopeJS/interface-database/pull/153))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.7 ([#156](https://github.com/AntelopeJS/interface-database/pull/156))
- **deps:** Update antelopejs packages ([#157](https://github.com/AntelopeJS/interface-database/pull/157))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.8 ([#158](https://github.com/AntelopeJS/interface-database/pull/158))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.9 ([#160](https://github.com/AntelopeJS/interface-database/pull/160))
- **deps:** Update antelopejs packages ([#159](https://github.com/AntelopeJS/interface-database/pull/159))
- **deps:** Update dependency @types/node to ^22.20.8 ([#161](https://github.com/AntelopeJS/interface-database/pull/161))
- **deps:** Update pnpm to v10.34.10 ([#162](https://github.com/AntelopeJS/interface-database/pull/162))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.13 ([#163](https://github.com/AntelopeJS/interface-database/pull/163))
- **deps:** Update antelopejs packages ([#164](https://github.com/AntelopeJS/interface-database/pull/164))
- **deps:** Update antelopejs packages ([#166](https://github.com/AntelopeJS/interface-database/pull/166))
- **deps:** Keep the 0.4 line free of a Node.js floor ([#170](https://github.com/AntelopeJS/interface-database/pull/170))

### 🤖 CI

- Run the interface-consumers job ([#154](https://github.com/AntelopeJS/interface-database/pull/154))

### ❤️ Contributors

- Antony Rizzitelli

## v0.4.6

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.4.5...v0.4.6)

### 🚀 Enhancements

- Promote work/2026-12-06-fix-the-bugs-and-gaps-found-in-the-2026-93556d1c to main ([#148](https://github.com/AntelopeJS/interface-database/pull/148))
- Promote work/2026-12-06-fix-the-bugs-and-gaps-found-in-the-2026-93556d1c to main ([#150](https://github.com/AntelopeJS/interface-database/pull/150))

### 📖 Documentation

- **staged-query:** Document update by function or document and its guard ([#141](https://github.com/AntelopeJS/interface-database/pull/141))

### 📦 Build

- **ci:** Sync tooling-configs 0.10.12 ([#130](https://github.com/AntelopeJS/interface-database/pull/130))
- **deps:** Move tooling-configs to 0.10.14 ([#133](https://github.com/AntelopeJS/interface-database/pull/133))
- **deps:** Move tooling-configs to 0.10.15 ([#134](https://github.com/AntelopeJS/interface-database/pull/134))
- **deps:** Move tooling-configs to 0.10.18 and core to 1.25 ([#138](https://github.com/AntelopeJS/interface-database/pull/138))

### 🏡 Chore

- **deps:** Update dependency eslint-plugin-perfectionist to v5.14.0 ([#127](https://github.com/AntelopeJS/interface-database/pull/127))
- **deps:** Update antelopejs packages ([#131](https://github.com/AntelopeJS/interface-database/pull/131))
- **deps:** Update non-major dependencies ([#132](https://github.com/AntelopeJS/interface-database/pull/132))
- **deps:** Update dependency @antelopejs/core to v1.24.12 ([#135](https://github.com/AntelopeJS/interface-database/pull/135))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.16 ([#120](https://github.com/AntelopeJS/interface-database/pull/120))
- **deps:** Update dependency @types/node to ^22.20.7 ([#137](https://github.com/AntelopeJS/interface-database/pull/137))
- **deps:** Update dependency @types/chai to v5 ([#139](https://github.com/AntelopeJS/interface-database/pull/139))
- **deps:** Update dependency chai to v6 ([#140](https://github.com/AntelopeJS/interface-database/pull/140))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.19 ([#136](https://github.com/AntelopeJS/interface-database/pull/136))
- **deps:** Update dependency @antelopejs/core to v1.25.2 ([#142](https://github.com/AntelopeJS/interface-database/pull/142))
- **deps:** Update dependency @antelopejs/core to v1.25.3 ([#143](https://github.com/AntelopeJS/interface-database/pull/143))
- **deps:** Update antelopejs tooling configs ([#144](https://github.com/AntelopeJS/interface-database/pull/144))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.22 ([#145](https://github.com/AntelopeJS/interface-database/pull/145))

### ❤️ Contributors

- Antony Rizzitelli

## v0.4.5

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.4.4...v0.4.5)

### 🚀 Enhancements

- Export IsStagedObject brand guard ([#128](https://github.com/AntelopeJS/interface-database/pull/128))

### 🩹 Fixes

- **test:** Give suite hooks 10s so the cold Windows first connection passes ([#125](https://github.com/AntelopeJS/interface-database/pull/125))

### 🏡 Chore

- **deps:** Pin @antelopejs/mongodb ~1.8.14 and add 0.4.4 upgrade notes ([#122](https://github.com/AntelopeJS/interface-database/pull/122))
- **deps:** Update dependency @antelopejs/core to v1.24.8 ([#123](https://github.com/AntelopeJS/interface-database/pull/123))
- **deps:** Update dependency @types/node to v22.20.5 ([#124](https://github.com/AntelopeJS/interface-database/pull/124))
- **deps:** Update dependency @types/semver to v7.8.0 ([#126](https://github.com/AntelopeJS/interface-database/pull/126))
- **deps:** Update dependency @antelopejs/mongodb to v1.8.15 ([#116](https://github.com/AntelopeJS/interface-database/pull/116))
- **deps:** Update antelopejs tooling configs ([#129](https://github.com/AntelopeJS/interface-database/pull/129))

### ❤️ Contributors

- Antony Rizzitelli

## v0.4.4

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.4.3...v0.4.4)

### 🚀 Enhancements

- **staged-query:** Record whether update takes a function or a document ([#112](https://github.com/AntelopeJS/interface-database/pull/112))
- **staged-query:** Export UpdatesByFunction and Func to narrow update args ([#118](https://github.com/AntelopeJS/interface-database/pull/118))

### 📦 Build

- Roll out the trunk CI with tooling-configs 0.8.9 ([#107](https://github.com/AntelopeJS/interface-database/pull/107))

### 🏡 Chore

- Promote next to main ([#103](https://github.com/AntelopeJS/interface-database/pull/103))
- Promote next to main ([#106](https://github.com/AntelopeJS/interface-database/pull/106))
- Adopt tooling-configs 0.10 ([#111](https://github.com/AntelopeJS/interface-database/pull/111))
- **deps:** Update dependency @antelopejs/core to v1.24.7 ([#114](https://github.com/AntelopeJS/interface-database/pull/114))
- **deps:** Update dependency oxlint-tsgolint to v7.0.2008 ([#117](https://github.com/AntelopeJS/interface-database/pull/117))
- **deps:** Update dependency rimraf to v6.1.4 ([#119](https://github.com/AntelopeJS/interface-database/pull/119))

### ✅ Tests

- **update:** Write a document shaped like a func stage as a document ([#115](https://github.com/AntelopeJS/interface-database/pull/115))
- **update:** Cover an update by a function of the row ([#121](https://github.com/AntelopeJS/interface-database/pull/121))

### 🤖 CI

- Re-sync the AntelopeJS pack for the release app ([#109](https://github.com/AntelopeJS/interface-database/pull/109))
- Stop forwarding the retired RELEASE_GITHUB_TOKEN ([#110](https://github.com/AntelopeJS/interface-database/pull/110))

### Upgrade notes

- **An update records how it was given.** `update` now records `options.by`: `"function"` when the update is a function of the row, `"document"` otherwise. The `UpdatesByFunction` guard, exported from `@antelopejs/interface-database/staged-query` with the `Func` type, checks `options.by` and narrows `args[0]` to `Func`. A database module must branch on it: a document shaped like a func stage is written as a document, and a function of the row is evaluated. The conformance suite in `dist/tests` covers both. Modules that honour it: `@antelopejs/mongodb` 1.8.14, `@antelopejs/postgres` 0.4.5, `@antelopejs/mysql` 0.2.9, `@antelopejs/rethinkdb` 1.10.8.

### ❤️ Contributors

- Antony Rizzitelli

## v0.4.3

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.4.2...v0.4.3)

### 📦 Build

- **deps:** Move to @antelopejs/tooling-configs 0.8 and the next branch model ([#100](https://github.com/AntelopeJS/interface-database/pull/100))

### ❤️ Contributors

- Antony Rizzitelli

## v0.4.2

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.4.1...v0.4.2)

### 📦 Build

- **deps:** Move @antelopejs/mongodb to 1.8.4 and @antelopejs/core to 1.24 ([#98](https://github.com/AntelopeJS/interface-database/pull/98))

### ✅ Tests

- **change-feeds:** Read a feed on the default instance and across instances ([#99](https://github.com/AntelopeJS/interface-database/pull/99))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.4.1

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.4.0...v0.4.1)

### 🚀 Enhancements

- **query:** ReadCursor hands over rows in batches ([#97](https://github.com/AntelopeJS/interface-database/pull/97))

### 📖 Documentation

- **changelog:** Upgrade notes of interface-database 0.4.0 ([#93](https://github.com/AntelopeJS/interface-database/pull/93))

### 📦 Build

- **deps:** Move to tooling-configs 0.7.1 and cap @antelopejs ranges below the next minor ([#95](https://github.com/AntelopeJS/interface-database/pull/95))

### ✅ Tests

- **change-feeds:** Wait for the feed to open instead of sleeping ([#96](https://github.com/AntelopeJS/interface-database/pull/96))

### 🤖 CI

- Run the checks on Windows beside Linux ([#94](https://github.com/AntelopeJS/interface-database/pull/94))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.4.0

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.3.3...v0.4.0)

### Upgrade notes

- **A query is no longer a promise.** `Query` has no `then()`, and `QueryExecution` no longer extends `PromiseLike`. `await query` gives back the query object and sends nothing to the provider. Run a query with `run()`, or read it with `cursor()` or `for await`. A query in `Promise.all([...])`, or returned from an `async` function, is no longer run either. TypeScript rejects a query passed where a `PromiseLike` is expected, and the `typescript/await-thenable` lint rule reports `await` on a query and a query passed to `Promise.all`, `Promise.race` or another promise aggregator. The conformance suite in `dist/tests` runs every query with `run()`. A database module implements nothing new.

  ```ts
  // Before
  const adults = await users.filter((u) => u.key("age").ge(18));
  // After
  const adults = await users.filter((u) => u.key("age").ge(18)).run();
  ```

- **`cast()` returns a new object.** `Datum#cast`, `Stream#cast` and `ValueProxy#cast` return a new object with the same stages, built by the new `StagedObject` constructor form `new X(undefined, previous)`, which records no stage. `cast()` on a `Table`, a `Selection` or a `SingleSelection` returns a plain `Stream` or `Datum`, the class its type already declared. Code that compared the result with its receiver, or relied on it keeping the subclass methods at runtime, such as a table's `insert` or `getAll`, keeps the receiver instead.

  ```ts
  // Before: the same object, still a Table at runtime
  table.cast<Row>() === table; // true
  // After: a new Stream with the same stages
  table.cast<Row>() === table; // false
  table.cast<Row>().build(); // equal to table.build()
  ```

- **`Schema.get()` takes no type arguments.** The registry keeps none, so `Schema.get(id)` returns `Schema<any, unknown> | undefined`: tables hold `any` documents, and the definition is typed `unknown`. A typed lookup such as `Schema.get<{ users: User }>(id)` fails to compile (TS2558). Query typed tables through the schema object the constructor returned. On the runtime entry, `Schema.list().get(id)` returns the schema with its definition typed `SchemaDefinition`.

  ```ts
  // Before
  const schema = Schema.get<{ users: User }>("myapp")!;
  // After: export the schema you define, and import it
  export const schema = new Schema<{ users: User }>("myapp", definition);
  ```

- **The build-only `Query<T>` keeps its result type.** Loaded from `@antelopejs/interface-database/staged-query` alone, `Query<T>` now uses `T`, so `ExtractType` reads the result type of a `Datum` or a `Stream` a mapper returns, and a `Query<string>` is no longer assignable to a `Query<number>`. Code that relied on that assignment fails to compile.

  ```ts
  // Before, build-only entry: compiled, typed unknown
  const q: Query<number> = schema.createInstance(); // Query<string>
  // After: TS2322
  ```

- **`StagedObject#callfunc` checks its argument classes.** The protected method takes one or two `StagedConstructor`s, and each must build the parameter type `func` declares. A subclass that passed `ValueProxy<unknown>` for a parameter typed `ValueProxy<T>` passes `ValueProxy<T>`.

  ```ts
  // Before
  this.callfunc(mapper, Stream<T>, ValueProxy<unknown>);
  // After
  this.callfunc(
    mapper,
    Stream<T>,
    ValueProxy<K extends keyof T ? T[K] : unknown>,
  );
  ```

### 🚀 Enhancements

- **staged-query:** ⚠️  Drop casts, thenable queries and caller-typed schema lookups ([#91](https://github.com/AntelopeJS/interface-database/pull/91))

### 💅 Refactors

- **tests:** Drop the no-unused-expressions suppression ([#88](https://github.com/AntelopeJS/interface-database/pull/88))

### 📖 Documentation

- **readme:** List the mysql and postgres backends among the implementations ([#89](https://github.com/AntelopeJS/interface-database/pull/89))

### ✅ Tests

- **atomic:** Move off-contract refusal checks into an untyped spec ([#90](https://github.com/AntelopeJS/interface-database/pull/90))

### 🤖 CI

- **release:** Accept an exact release-version on dispatch ([#92](https://github.com/AntelopeJS/interface-database/pull/92))

#### ⚠️ Breaking Changes

- **staged-query:** ⚠️  Drop casts, thenable queries and caller-typed schema lookups ([#91](https://github.com/AntelopeJS/interface-database/pull/91))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.3.3

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.3.2...v0.3.3)

### 🚀 Enhancements

- **staged-query:** Read dotted index fields, orderBy names and lookup keys as nested paths ([#87](https://github.com/AntelopeJS/interface-database/pull/87))

### 📖 Documentation

- **readme:** Adopt the AntelopeJS framework README style ([#86](https://github.com/AntelopeJS/interface-database/pull/86))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.3.2

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.3.1...v0.3.2)

### 🩹 Fixes

- **verify:** Cover the stage recorder in every feature that records stages ([#79](https://github.com/AntelopeJS/interface-database/pull/79))
- **selection:** Accept a getAll key proxy of any SelectionKey type ([#80](https://github.com/AntelopeJS/interface-database/pull/80))

### 📖 Documentation

- **schema:** State that a refused registration fails the schema's queries ([#81](https://github.com/AntelopeJS/interface-database/pull/81))
- **changelog:** Upgrade notes of interface-database 0.3.0 ([#84](https://github.com/AntelopeJS/interface-database/pull/84))

### 📦 Build

- **deps:** Bump @antelopejs packages to the 2026-11-06 releases ([#78](https://github.com/AntelopeJS/interface-database/pull/78))
- **deps:** Bump @antelopejs/tooling-configs to 0.4.0 ([#82](https://github.com/AntelopeJS/interface-database/pull/82))
- **deps:** Bump @antelopejs/tooling-configs to 0.5.0 ([#83](https://github.com/AntelopeJS/interface-database/pull/83))
- **deps:** Bump @antelopejs/tooling-configs to 0.5.1 ([#85](https://github.com/AntelopeJS/interface-database/pull/85))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.3.1

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.3.0...v0.3.1)

### 🩹 Fixes

- **skills:** Route decorator table classes away from database-interface ([#75](https://github.com/AntelopeJS/interface-database/pull/75))

### 📖 Documentation

- **readme:** Link the package to AntelopeJS and AntelopeJS DMS ([afac09f](https://github.com/AntelopeJS/interface-database/commit/afac09f))

### 🏡 Chore

- **verify:** Remove seeded runs from the verification skill ([#74](https://github.com/AntelopeJS/interface-database/pull/74))
- **ci:** Remove the weekly mutation caller ([#76](https://github.com/AntelopeJS/interface-database/pull/76))

### 🤖 CI

- Call ci-node.yml@v1 ([#77](https://github.com/AntelopeJS/interface-database/pull/77))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.3.0

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.2.0...v0.3.0)

### Upgrade notes

- **`update()` with an `any`-typed argument resolves to `never`.** Reading its result, for example `.run()`, fails to compile (TS2339). A function argument still matches only the updater overload and an object argument only the document overload, so typed calls are unchanged. Unchecked `any` writes become compile errors. `ReturnType<typeof table.update>` is now `Query<number>`, so `await ...run()` is a `number` instead of `any` ([#65](https://github.com/AntelopeJS/interface-database/pull/65)).
- **The entries of a `FieldType` codec are typed `unknown`.** `IoTsCodec` is now a type alias with the same members, so `Object.entries` on a codec gives `[string, unknown]` instead of `[string, any]`. A consumer that passed those entries on as `FieldType` stops compiling. Narrow each entry first. Every value assignable to `FieldType` before still is ([#63](https://github.com/AntelopeJS/interface-database/pull/63)).
- **Stage operands are checked as query values.** A generic `T` operand, or a class instance with methods such as `ObjectId`, no longer compiles as a stage operand. Neither does an operand that holds a `bigint`, a `symbol`, a function or a value typed `unknown`. `eq`, `ne`, `gt`, `ge`, `lt`, `le` and `includes` check their operand against the receiver's type. `constant`, `default`, `sub`, `merge` and the default of `key` refuse an `interface`-typed record: declare it with `type`. A generic `K extends keyof T` no longer compiles as a `ValueProxy.key`. `any` stays `any` ([#62](https://github.com/AntelopeJS/interface-database/pull/62)).
- **Query stages are typed by name.** `QueryStage` is a union discriminated on `stage`, built from the new exported `QueryStageMap`, and `QueryStage(name, options, ...args)` is typed by name. The protected `StagedObject#stage(type, stage)` takes a built `QueryStage`. `ValueProxy#eq` and `#ne` take `StagedObject | T` instead of `unknown`. `pluck` answers `Pick<T, K>` and `without` answers `Omit<T, K>`. Key, table, index and field names are `keyof T & string`. `Table#between` bounds are `T[TK] & IndexBound`, so a field that holds no index value stops compiling as a bound. `ValueProxy#add` takes an operand that fits its receiver, so two dates, or a string on a number, stop at compile time ([#51](https://github.com/AntelopeJS/interface-database/pull/51)).
- **Written documents are typed as write values.** `DeepPartial` drops `bigint` and `symbol` leaves, maps a field typed `unknown` to `WriteValue`, keeps a field typed `any` as `any`, and maps any other non-object type to `never`. The `insert`, `update` and `replace` builders compile only while every leaf of the document is a `WriteValue`: text, a number, a boolean, `null`, `undefined`, a `Date`, a list or a nested document ([#59](https://github.com/AntelopeJS/interface-database/pull/59)).

### 📖 Documentation

- **readme:** Use one Discord invite ([#57](https://github.com/AntelopeJS/interface-database/pull/57))
- **github:** Send questions and ideas to Discord ([#64](https://github.com/AntelopeJS/interface-database/pull/64))

### 📦 Build

- **deps:** Test against @antelopejs/mongodb 1.6.0 ([#46](https://github.com/AntelopeJS/interface-database/pull/46))
- **deps:** Bump @antelopejs/tooling-configs to 0.2.17 ([#48](https://github.com/AntelopeJS/interface-database/pull/48))

### 🏡 Chore

- Land the cleanup campaign on main ([#71](https://github.com/AntelopeJS/interface-database/pull/71))
- Land the cleanup campaign on main ([#72](https://github.com/AntelopeJS/interface-database/pull/72))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.2.0

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.1.11...v0.2.0)

### 🚀 Enhancements

- **database:** ⚠️  Tighten the published contract ([960eb17](https://github.com/AntelopeJS/interface-database/commit/960eb17))

### 💅 Refactors

- Clean the repo with the guardrail pack ([#43](https://github.com/AntelopeJS/interface-database/pull/43))
- Clear avoidable findings with pack 0.2.11 ([#44](https://github.com/AntelopeJS/interface-database/pull/44))

### 📖 Documentation

- **changelog:** Upgrade notes of interface-database 0.1.11 ([#38](https://github.com/AntelopeJS/interface-database/pull/38))

### 📦 Build

- Adopt the AntelopeJS guardrail pack ([#39](https://github.com/AntelopeJS/interface-database/pull/39))

### 🏡 Chore

- Configure Renovate with the shared preset ([#40](https://github.com/AntelopeJS/interface-database/pull/40))

### ✅ Tests

- **skills:** Add eval cases for database-interface ([#41](https://github.com/AntelopeJS/interface-database/pull/41))

#### ⚠️ Breaking Changes

- **database:** ⚠️  Tighten the published contract ([960eb17](https://github.com/AntelopeJS/interface-database/commit/960eb17))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))

## v0.1.11

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.1.10...v0.1.11)

### Upgrade notes

- `IndexDefinition.unique?: boolean`: two rows of one instance may not share the key of the index (unique within each instance, `crossInstance` or not) ([#37](https://github.com/AntelopeJS/interface-database/pull/37)).
- `DuplicateKeyError(index, fields)` is thrown by the database module when a write would duplicate the key of a unique index, the primary key `_id` included (`index: "_id"`, `fields: ["_id"]`). Recognise it with `IsDuplicateKeyError(value)`, which works across interface copies (`instanceof` does not).
- Implementers must honour `unique` and throw `DuplicateKeyError`: drivers implementing this contract declare `>=0.1.11 <0.2.0` (`@antelopejs/mongodb` 1.5, `@antelopejs/postgres` 0.2.2, `@antelopejs/rethinkdb` 1.5). This contract ships as a patch release; an older driver does not throw the typed error.

### 🚀 Enhancements

- **schema:** Unique indexes and a typed DuplicateKeyError ([#37](https://github.com/AntelopeJS/interface-database/pull/37))

### 📖 Documentation

- Improve task-based onboarding and contract guidance ([#34](https://github.com/AntelopeJS/interface-database/pull/34))
- Clarify learning paths and illustrate real outcomes ([#36](https://github.com/AntelopeJS/interface-database/pull/36))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.1.10

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.1.9...v0.1.10)

### 📖 Documentation

- Rewrite the README ([#31](https://github.com/AntelopeJS/interface-database/pull/31))
- **agents:** Simplify repository guidance ([#32](https://github.com/AntelopeJS/interface-database/pull/32))
- Align typed queries and change feeds with current API ([#33](https://github.com/AntelopeJS/interface-database/pull/33))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.1.9

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.1.8...v0.1.9)

### 🚀 Enhancements

- **query:** Recognise query objects from another interface instance ([#29](https://github.com/AntelopeJS/interface-database/pull/29))

### ❤️ Contributors

- Thomas ([@Thomasims](http://github.com/Thomasims))

## v0.1.8

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.1.7...v0.1.8)

### 🚀 Enhancements

- **schema:** Add crossInstance flag to IndexDefinition ([#27](https://github.com/AntelopeJS/interface-database/pull/27))

### 📖 Documentation

- **readme:** Remove social card image ([#22](https://github.com/AntelopeJS/interface-database/pull/22))

### 🏡 Chore

- Align community files with the organization defaults ([#21](https://github.com/AntelopeJS/interface-database/pull/21))
- Remove .git-blame-ignore-revs ([#23](https://github.com/AntelopeJS/interface-database/pull/23))

### 🤖 CI

- Use shared npm release workflow ([#20](https://github.com/AntelopeJS/interface-database/pull/20))
- **release:** Release next from a dedicated branch and restore requireCommits ([#24](https://github.com/AntelopeJS/interface-database/pull/24))
- **release:** Reference the shared release workflows through v1 ([#25](https://github.com/AntelopeJS/interface-database/pull/25))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.1.7

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.1.6...v0.1.7)

### 🚀 Enhancements

- **query:** Add standalone staged-query entry ([#19](https://github.com/AntelopeJS/interface-database/pull/19))

### ✅ Tests

- Use published mongodb 1.3.0 for interface conformance ([#18](https://github.com/AntelopeJS/interface-database/pull/18))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.1.6

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.1.5...v0.1.6)

### ✅ Tests

- **database:** Add backend atomic mutation conformance ([#17](https://github.com/AntelopeJS/interface-database/pull/17))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>

## v0.1.5

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.1.4...v0.1.5)

### 🚀 Enhancements

- **database:** Add explicit atomic single-record mutations ([#15](https://github.com/AntelopeJS/interface-database/pull/15))

### 🏡 Chore

- Replace Biome with oxlint, oxfmt and Knip ([#14](https://github.com/AntelopeJS/interface-database/pull/14))

### 🤖 CI

- Standardize npm releases ([#13](https://github.com/AntelopeJS/interface-database/pull/13))

### ❤️ Contributors

- Antony Rizzitelli <rizzitelli.antony@pm.me>
- Thomas ([@Thomasims](http://github.com/Thomasims))

## v0.1.4

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.1.3...v0.1.4)

### 🚀 Enhancements

- **skills:** Ship a consumer skill with the package ([#11](https://github.com/AntelopeJS/interface-database/pull/11))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>

## v0.1.3

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.1.2...v0.1.3)

## v0.1.2

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.1.1...v0.1.2)

### 🚀 Enhancements

- **selection:** Accept ValueProxy keys in Table.get and Table.getAll ([#9](https://github.com/AntelopeJS/interface-database/pull/9))

### 📖 Documentation

- Fix Stream.group() mapper parameter naming ([b4424bd](https://github.com/AntelopeJS/interface-database/commit/b4424bd))

### ✅ Tests

- Bump mongodb module to 1.2.1 and set test database name ([ac8a80b](https://github.com/AntelopeJS/interface-database/commit/ac8a80b))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>
- Thomasims <thomas@antelopejs.com>

## v0.1.1

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.1.0...v0.1.1)

### 🚀 Enhancements

- Explicit instance lifecycle; CROSS_TENANT → CROSS_INSTANCE ([#7](https://github.com/AntelopeJS/interface-database/pull/7))
- Accept io-ts codecs as table field types ([#8](https://github.com/AntelopeJS/interface-database/pull/8))

### ❤️ Contributors

- Thomas ([@Thomasims](http://github.com/Thomasims))

## v0.1.0

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.0.4...v0.1.0)

### 🚀 Enhancements

- Per-table tenantScoped + CROSS_TENANT + physicalStore ([#6](https://github.com/AntelopeJS/interface-database/pull/6))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>

## v0.0.4

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.0.3...v0.0.4)

### 🏡 Chore

- Package maintenance ([#5](https://github.com/AntelopeJS/interface-database/pull/5))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>

## v0.0.3

[compare changes](https://github.com/AntelopeJS/interface-database/compare/v0.0.2...v0.0.3)

### 💅 Refactors

- Switch test modules from local to npm packages ([dde5ce9](https://github.com/AntelopeJS/interface-database/commit/dde5ce9))

### 📖 Documentation

- Rewrite documentation for production readiness ([c4cb118](https://github.com/AntelopeJS/interface-database/commit/c4cb118))

### 🏡 Chore

- Update dependencies ([e6b77a7](https://github.com/AntelopeJS/interface-database/commit/e6b77a7))
- Upgrade test MongoDB binary to 8.0.8 ([8a442cf](https://github.com/AntelopeJS/interface-database/commit/8a442cf))

### ✅ Tests

- Add comprehensive test coverage ([#4](https://github.com/AntelopeJS/interface-database/pull/4))

### 🎨 Styles

- Format test config ([979b144](https://github.com/AntelopeJS/interface-database/commit/979b144))

### 🤖 CI

- Add test step to CI workflow ([58db837](https://github.com/AntelopeJS/interface-database/commit/58db837))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>
- Thomas ([@Thomasims](http://github.com/Thomasims))

## v0.0.2

### 🚀 Enhancements

- Initial interface-database package ([f73d27c](https://github.com/AntelopeJS/interface-database/commit/f73d27c))

### 📖 Documentation

- Clarify current version status ([b6ca2ce](https://github.com/AntelopeJS/interface-database/commit/b6ca2ce))
- Update license section in README.md ([e24f75b](https://github.com/AntelopeJS/interface-database/commit/e24f75b))
- Updates badge URL ([a9ca1a0](https://github.com/AntelopeJS/interface-database/commit/a9ca1a0))
- Improved shields ([#1](https://github.com/AntelopeJS/interface-database/pull/1))
- Fixed link to README.md dans docs/index.md ([#2](https://github.com/AntelopeJS/interface-database/pull/2))
- Added lookup feature documentation ([#3](https://github.com/AntelopeJS/interface-database/pull/3))

### 🏡 Chore

- Import existing codebase ([e636f47](https://github.com/AntelopeJS/interface-database/commit/e636f47))
- Rename version ([05f7fd2](https://github.com/AntelopeJS/interface-database/commit/05f7fd2))
- Rename license file ([fce108c](https://github.com/AntelopeJS/interface-database/commit/fce108c))
- Update @antelopejs/interface-core to 0.0.2 ([e73fc81](https://github.com/AntelopeJS/interface-database/commit/e73fc81))

### ❤️ Contributors

- Antony Rizzitelli <upd4ting@gmail.com>
- Glastis ([@Glastis](http://github.com/Glastis))

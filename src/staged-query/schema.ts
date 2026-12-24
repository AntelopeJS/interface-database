import { Query } from "./query";
import { Table } from "./selection";
import { QueryStage, StagedObject } from "./common";

/**
 * Secondary table index definition
 */
export interface IndexDefinition {
  /**
   * Fields to use for compound indexes
   *
   * A dotted field is a nested path: `"title.fr"` indexes `fr` inside `title`,
   * not a top-level key named `title.fr`. When omitted, the index name is the
   * field name and follows the same rule.
   */
  fields?: string[];

  /**
   * Whether or not this is a multi index
   */
  multi?: boolean;

  /**
   * Whether this index must also serve queries that run across all instances
   * ({@link CROSS_INSTANCE})
   *
   * When `true`, the driver also maintains an index usable by cross-instance
   * queries. Defaults to `false`: the index is optimized for queries scoped to
   * one instance, and cross-instance queries using it may be slow.
   *
   * This flag never changes query results, only performance.
   */
  crossInstance?: boolean;

  /**
   * Whether two rows of one instance may not share this index's key
   *
   * A write that would store a second row with the key is refused with a
   * `DuplicateKeyError`. The constraint holds within each instance: rows of
   * different instances may share a key, `crossInstance` or not. Give every
   * row a value for the index's fields, since databases differ on whether
   * rows missing them conflict.
   */
  unique?: boolean;
}

export type StringFieldType =
  | string
  | Array<StringFieldType>
  | { [subfield: string]: StringFieldType };

interface IoTsValidation {
  readonly _tag: "Left" | "Right";
}

/**
 * The shape of an io-ts codec that a schema field accepts
 *
 * Declared as a type alias so TypeScript gives it an implicit string index
 * signature: `Object.entries` on a codec lists its own enumerable properties
 * as `[string, unknown]`, where an interface would make them `any`.
 */
type IoTsCodec<A = unknown, O = unknown, I = unknown> = {
  readonly _A: A;
  readonly _O: O;
  readonly _I: I;
  readonly name: string;
  is(u: A | I): boolean;
  encode(a: A): O;
  decode(i: I): IoTsValidation;
};

export type FieldType = StringFieldType | IoTsCodec;

/**
 * Schema table definition
 */
export interface TableDefinition {
  /**
   * Field names and their data types
   */
  fields: Record<string, FieldType>;

  /**
   * List of secondary indexes
   */
  indexes: Record<string, IndexDefinition>;
}

/**
 * Table names and their definitions
 */
export interface SchemaDefinition {
  [tableName: string]: TableDefinition;
}

/**
 * Sentinel instance id meaning "operate across all instances of the schema".
 *
 * Secondary indexes are optimized for queries scoped to one instance; set
 * {@link IndexDefinition.crossInstance} on the indexes that cross-instance
 * queries rely on.
 */
export const CROSS_INSTANCE: unique symbol = Symbol.for(
  "@antelopejs/interface-database/CROSS_INSTANCE",
);

/**
 * Instance identifier accepted by {@link Schema.instance}.
 */
export type InstanceId = string | typeof CROSS_INSTANCE;

/**
 * A schema determines the structure of a database
 *
 * Each schema can have multiple instances. The internal organization of these
 * instances is left up to the module implementation.
 */
export class Schema<
  T = any,
  Definition = SchemaDefinition,
> extends StagedObject {
  private static readonly registry = new Map<string, Schema<any, unknown>>();

  /**
   * Retrieves a previously defined schema by its ID
   *
   * The registry keeps no type arguments, so the schema's document mapping is
   * `any` and its definition `unknown`. To query typed tables, use the schema
   * object the constructor returned.
   *
   * @param id Schema ID
   * @returns The schema instance, or undefined if not found
   */
  public static get(id: string): Schema<any, unknown> | undefined {
    return Schema.registry.get(id);
  }

  /**
   * Define a new schema with the given ID
   *
   * @param id ID of this schema, changing this will leave previous data inaccessible
   * @param definition Schema definition (tables, fields, indexes..)
   */
  public constructor(
    public readonly id: string,
    public readonly definition: Definition,
  ) {
    super(QueryStage("schema", { id }));
    Schema.registry.set(id, this);
  }

  /**
   * Gets a specific instance of the schema
   *
   * @param id Instance ID, or {@link CROSS_INSTANCE} for a cross-instance query
   * @returns Schema instance
   */
  public instance(id?: InstanceId) {
    return this.stage(SchemaInstance<T>, QueryStage("instance", { id }));
  }

  /**
   * Creates a new instance of the schema
   *
   * @param id Instance ID
   * @returns Created instance ID
   */
  public createInstance(id?: string) {
    return this.stage(Query<string>, QueryStage("createInstance", { id }));
  }

  /**
   * Destroys an existing instance of the schema
   *
   * @param id Instance ID
   */
  public destroyInstance(id?: string) {
    return this.stage(Query<void>, QueryStage("destroyInstance", { id }));
  }

  /**
   * Lists the IDs of named instances of this schema.
   *
   * The default (unnamed) instance is not included.
   *
   * @returns IDs of named instances of this schema
   */
  public listInstances() {
    return this.stage(Query<string[]>, QueryStage("listInstances", undefined));
  }

  /**
   * Waits for the indexes this schema declares, in all of its instances
   *
   * A database module may build indexes in the background, so that queries do
   * not wait for them. This query resolves once every index of the definition
   * registered when it runs is built. It starts no build, and no other query
   * waits because of it.
   *
   * It rejects with the module's error when a build fails or stops before its
   * end. The module may retry the build, so a later run can resolve.
   *
   * A module released before this query existed rejects it as a stage it does
   * not know. That rejection tells nothing about the indexes, which may be
   * built, missing or under way.
   */
  public waitForIndexes() {
    return this.stage(Query<void>, QueryStage("waitForIndexes"));
  }
}

/**
 * Schema instance, could be a database or a filtered portion of one depending on the implementation
 */
export class SchemaInstance<T> extends StagedObject {
  /**
   * Gets a table from the instance
   *
   * @param id Table name
   * @returns Table
   */
  public table<TK extends keyof T & string>(id: TK) {
    return this.stage(Table<T[TK]>, QueryStage("table", { id }));
  }

  /**
   * Waits for the indexes of this instance
   *
   * Where the database module builds the indexes of each instance apart, this
   * query waits for those of this instance alone. Where instances share their
   * indexes, and for {@link CROSS_INSTANCE}, it waits for those of the whole
   * schema. It resolves and rejects as {@link Schema.waitForIndexes} does.
   */
  public waitForIndexes() {
    return this.stage(Query<void>, QueryStage("waitForIndexes"));
  }
}

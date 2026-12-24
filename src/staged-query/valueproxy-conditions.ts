import type { OperandValue, QueryValue, StagedObject } from "./common";
import type { Datum } from "./datum";
import type { ValueProxy } from "./valueproxy";

/** A proxy of `T`, or a plain `T`. */
export type ValueProxyOrValue<T> = ValueProxy<T> | T;

export type Is<Left, Right, R> = Left extends Right ? R : never;

export type ArrayValue<T> = T extends (infer V)[] ? V : never;

export type IsArray<Left, Right, R> = Right extends (infer A)[]
  ? Is<A, Left, R>
  : never;

export type OnlyObject<T> = T extends object ? T : never;

type NullableOperand<V> = V | ValueProxy<V> | ValueProxy<V | null> | null;

/**
 * The operand `add` takes for a receiver: seconds for a date, a number for a
 * number, a string for a string, a list for a list. A `null` operand answers
 * null.
 */
export type AddOperand<T> = T extends Date | number
  ? NullableOperand<number>
  : T extends string
    ? NullableOperand<string>
    : T extends (infer V)[]
      ? NullableOperand<(V & QueryValue)[]>
      : never;

/**
 * An operand of the same type as a value proxy of `T`: a proxy of `T`, a plain
 * `T` that a stage can record, as {@link OperandValue} describes it, or a datum
 * of `T`, such as an aggregate of a group's rows. An aggregate of an optional
 * field is a `Datum<number>`, so a datum of a non-null `T` is an operand too.
 */
export type QueryOperand<T> =
  | Datum<T>
  | Datum<NonNullable<T>>
  | ValueProxy<T>
  | OperandValue<T>;

/**
 * An operand whose type is inferred from the argument: a proxy of `T`, or a
 * `T` that is itself a {@link QueryValue}.
 */
export type InferredOperand<T> = ValueProxy<T> | (T & QueryValue);

/** The operand of `eq` and `ne`: a constant of the receiver's type, or any expression. */
export type EqualityOperand<T> = StagedObject | OperandValue<T>;

/**
 * The operand of `includes`: an element of the receiver's list, or anything
 * when the receiver is `any`, which stays the caller's opt-out.
 */
export type ElementOperand<T> = QueryOperand<
  0 extends 1 & T ? any : ArrayValue<T>
>;

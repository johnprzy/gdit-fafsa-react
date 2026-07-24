type Primitive = string | number | boolean | undefined | null;

/**
 * Dot-path union into T. Deliberately shallow: a leaf, or one level of
 * nested object full of leaves. No arbitrary depth, no arrays. If T ever
 * grows a third nesting level or an array field, this needs generalizing
 * rather than extending in place.
 */
export type Path<T> = {
  [K in keyof T & string]: NonNullable<T[K]> extends Primitive
    ? K
    : NonNullable<T[K]> extends object
      ? `${K}.${keyof NonNullable<T[K]> & string}`
      : never;
}[keyof T & string];

export type PathValue<
  T,
  P extends string,
> = P extends `${infer K}.${infer Rest}`
  ? K extends keyof T
    ? PathValue<NonNullable<T[K]>, Rest>
    : never
  : P extends keyof T
    ? T[P]
    : never;

/** Filters Path<T> down to paths whose value is assignable to V. */
export type PathOfType<T, V> = {
  [P in Path<T>]: PathValue<T, P> extends V | undefined ? P : never;
}[Path<T>];

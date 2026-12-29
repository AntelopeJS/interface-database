/** Resolves `true` if `pending` settles within `ms` milliseconds, `false` otherwise. */
export function SettlesWithin(pending: Promise<unknown>, ms: number) {
  return new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), ms);
    const settle = () => {
      clearTimeout(timer);
      resolve(true);
    };
    pending.then(settle, settle);
  });
}

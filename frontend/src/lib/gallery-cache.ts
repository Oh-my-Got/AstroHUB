/** One aggregate read per page lifecycle, shared by simultaneous consumers. */
export function createGalleryCacheReader(read: () => Promise<unknown>) {
  let task: Promise<unknown> | undefined;
  let pending = false;
  return {
    load(retry = false): Promise<unknown> {
      if (retry && !pending) task = undefined;
      if (!task) {
        pending = true;
        task = Promise.resolve().then(read).finally(() => { pending = false; });
      }
      return task;
    },
  };
}

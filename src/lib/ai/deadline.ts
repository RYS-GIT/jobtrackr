/** Races `promise` against a shared deadline (epoch ms). Rejects with "timed out after {totalMs}ms". */
export async function withDeadline<T>(promise: Promise<T>, deadline: number, totalMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`timed out after ${totalMs}ms`)),
      Math.max(deadline - Date.now(), 0),
    );
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

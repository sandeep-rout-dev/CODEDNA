/** Downloads one of the engine's files, and makes sure that all of it arrived. */

const TIMES = 3;
const STILL = 20_000; // milliseconds without a single byte

/** Asking again wouldn't help. */
class NotThere extends Error {}

/**
 * On a poor connection a download can be lost or, in some browsers, end early without an error.
 * So its length is checked, and a broken file is asked for again: past the browser's own copy,
 * which may be the broken one. The same goes for one that stops without ending. How long a
 * download takes doesn't matter, as long as something arrives.
 */
export async function download(name: string, { sizes = __SIZES__, address = `/vendor/${__VENDOR__}/${name}`, pause = 400, still = STILL, onProgress = () => {} }: {
  sizes?: Record<string, number>; address?: string; pause?: number; still?: number;
  /** Called with the number of bytes that have just arrived. */
  onProgress?(bytes: number): void;
} = {}): Promise<Uint8Array> {
  for (let time = 1; ; time++) {
    const stop = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let giveUp: (error: Error) => void;
    const stalled = new Promise<never>((_, reject) => (giveUp = reject));
    stalled.catch(() => {}); // it may come after another failure
    const goesOn = () => {
      clearTimeout(timer);
      timer = setTimeout(() => (giveUp(new Error(`${name} stopped arriving`)), stop.abort()), still);
    };
    try {
      goesOn();
      const asked = fetch(address, { signal: stop.signal, ...(time > 1 && { cache: "reload" }) });
      const response = await Promise.race([asked, stalled]);
      if (response.status >= 400 && response.status < 500) throw new NotThere(`${name} could not be downloaded (${response.status})`);
      if (!response.ok) throw new Error(`${name} could not be downloaded (${response.status})`);
      const parts: Uint8Array[] = [];
      for (const reader = response.body!.getReader(); ;) {
        goesOn();
        const { done, value } = await Promise.race([reader.read(), stalled]);
        if (done) break;
        parts.push(value);
        onProgress(value.length);
      }
      const bytes = joined(parts);
      if (name in sizes && bytes.length !== sizes[name]) throw new Error(`${name} was cut short`);
      return bytes;
    } catch (error) {
      if (time === TIMES || error instanceof NotThere) throw error;
      await new Promise((resolve) => setTimeout(resolve, pause * time));
    } finally {
      clearTimeout(timer);
    }
  }
}

function joined(parts: Uint8Array[]) {
  const whole = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}

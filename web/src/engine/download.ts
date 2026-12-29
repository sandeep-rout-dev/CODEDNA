/** Downloads one of the engine's files, and makes sure that all of it arrived. */

const TIMES = 3;

/** Asking again wouldn't help. */
class NotThere extends Error {}

/**
 * On a poor connection a download can be lost or, in some browsers, end early without an error.
 * So its length is checked, and a broken file is asked for again: past the browser's own copy,
 * which may be the broken one.
 */
export async function download(name: string, { sizes = __SIZES__, pause = 400 } = {}): Promise<Uint8Array> {
  for (let time = 1; ; time++) {
    try {
      const response = await fetch(`/vendor/${__VENDOR__}/${name}`, time > 1 ? { cache: "reload" } : {});
      if (response.status >= 400 && response.status < 500) throw new NotThere(`${name} could not be downloaded (${response.status})`);
      if (!response.ok) throw new Error(`${name} could not be downloaded (${response.status})`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (name in sizes && bytes.length !== sizes[name]) throw new Error(`${name} was cut short`);
      return bytes;
    } catch (error) {
      if (time === TIMES || error instanceof NotThere) throw error;
      await new Promise((resolve) => setTimeout(resolve, pause * time));
    }
  }
}

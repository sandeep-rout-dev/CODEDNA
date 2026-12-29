/** A group of engine workers, with calls as promises. */

type Pending = { resolve(value: any): void; reject(error: Error): void };

/** Milliseconds in which nothing arrives before the engine is started again. A slow connection still brings something. */
export const STILL = 60_000;

/** One worker. Once it has crashed or been stopped, every call to it fails. */
class Handle {
  readonly ready: Promise<unknown>;
  private worker!: Worker;
  private starting = true;
  private waiting = new Map<number, Pending>();
  private next = 0;
  private dead: Error | null = null;

  constructor() {
    this.ready = this.open(false)
      .catch((error) => {
        if (this.dead) throw error; // it was stopped
        console.warn("Loading the engine again:", error);
        this.worker.terminate();
        return this.open(true); // most often a download was cut short: this time each file is checked
      })
      .then(() => void (this.starting = false), (error) => {
        this.end(error);
        throw error;
      });
    this.ready.catch(() => {}); // reported to whoever waits for it
  }

  private open(careful: boolean) {
    let timer: ReturnType<typeof setTimeout>;
    const goesOn = () => {
      clearTimeout(timer);
      timer = setTimeout(() => this.refuse(new Error("The engine made no progress")), STILL);
    };
    goesOn();
    this.worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    this.worker.onmessage = ({ data }) => {
      if (data.progress) return goesOn();
      const pending = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if (data.ok) pending?.resolve(data.value);
      else pending?.reject(new Error(data.error));
    };
    this.worker.onerror = (event) => {
      event.preventDefault();
      const error = new Error(event.message || "A worker crashed");
      if (this.starting) this.refuse(error);
      else this.end(error);
    };
    return this.call("init", [careful]).finally(() => clearTimeout(timer));
  }

  call(op: string, args: unknown[]): Promise<any> {
    if (this.dead) return Promise.reject(this.dead);
    return new Promise((resolve, reject) => {
      const id = this.next++;
      this.waiting.set(id, { resolve, reject });
      this.worker.postMessage({ id, op, args });
    });
  }

  get alive() {
    return !this.dead;
  }

  end(reason = new Error("The engine was stopped")) {
    if (this.dead) return;
    this.dead = reason;
    this.worker.terminate();
    this.refuse(reason);
  }

  private refuse(reason: Error) {
    for (const { reject } of this.waiting.values()) reject(reason);
    this.waiting.clear();
  }
}

/** A started worker that nobody is using: the next pool takes it, saving the loading time. */
let spare: Handle | null = null;

function takeHandle() {
  const handle = spare;
  spare = null;
  return handle?.alive ? handle : new Handle();
}

/** Start loading the engine before it is needed. */
export function warmUp() {
  if (!spare?.alive) spare = new Handle();
}

export function workerCount(cores: number, memoryGb = 8): number {
  const free = Math.min(8, Math.max(1, cores - 1));
  return memoryGb <= 4 ? Math.min(3, free) : free;
}

export class Pool {
  private constructor(private readonly handles: Handle[]) {}

  static async start(size: number, onProgress?: (done: number) => void): Promise<Pool> {
    const pool = new Pool([takeHandle()]);
    let done = 0;
    const ready = (handle: Handle) => handle.ready.then(() => onProgress?.(++done));
    try {
      await ready(pool.handles[0]); // it downloads the engine; the others find it in the browser's cache
      while (pool.handles.length < size) pool.handles.push(takeHandle());
      await Promise.all(pool.handles.slice(1).map(ready));
    } catch (error) {
      pool.stop();
      throw error;
    }
    return pool;
  }

  get size() {
    return this.handles.length;
  }

  call<T>(worker: number, op: string, args: unknown[]): Promise<T> {
    return this.handles[worker].call(op, args);
  }

  /** Put a new worker in the place of one that crashed. */
  async restart(worker: number) {
    this.handles[worker].end();
    this.handles[worker] = new Handle();
    await this.handles[worker].ready;
  }

  stop() {
    for (const handle of this.handles) handle.end();
  }

  /** Finished without trouble: keep one worker ready and stop the others. */
  release() {
    const [first, ...others] = this.handles;
    for (const handle of others) handle.end();
    if (spare?.alive) first.end();
    else spare = first;
  }
}

/** Test page: the whole engine in one worker, on the class in tests/parity. */
import corpus from "../tests/parity/corpus.json";

const worker = new Worker(new URL("./engine/worker.ts", import.meta.url), { type: "module" });
let next = 0;

const call = (op: string, ...args: unknown[]) =>
  new Promise<any>((resolve, reject) => {
    const id = next++;
    worker.addEventListener("message", ({ data }) => {
      if (data.id === id) data.ok ? resolve(data.value) : reject(new Error(data.error));
    });
    worker.addEventListener("error", (e) => reject(new Error(e.message)));
    worker.postMessage({ id, op, args });
  });

(window as any).runParity = async () => {
  await call("init");
  const slices = [];
  for (let i = 0; i < corpus.length; i += 15)
    slices.push(await call("prepare_slice", JSON.stringify({ submissions: corpus.slice(i, i + 15), starter: [] })));
  const { pairs } = JSON.parse(await call("load", slices));
  const ranges = [];
  for (let i = 0; i < pairs; i += 200) ranges.push(await call("compare_range", i, i + 200));
  return call("finish", ranges);
};

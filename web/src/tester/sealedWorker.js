// Runs inside the sealed area: one worker, one Python, one student's program.
//
// It has no connection, so it is handed every file it needs as bytes. First message:
// {files}, answered by {"ready": true}. Second: {request}, answered by the reports of
// engine/codedna/sandbox.py and then {"finished": true}. Answers are JSON text.

const send = (message) => postMessage(JSON.stringify(message));
const text = (bytes) => new TextDecoder().decode(bytes);
// Not from a blob: address, because Safari refuses those in an area without an origin.
const load = (bytes) => import("data:text/javascript;charset=utf-8," + encodeURIComponent(text(bytes)));

async function start(files) {
  const real = globalThis.fetch;
  // Python's loader asks for its files by address; give it the bytes instead.
  globalThis.fetch = async (address) => {
    const name = String(address).split("/").at(-1);
    if (!files[name]) throw new Error(`Not handed over: ${name}`);
    const type = name.endsWith(".wasm") ? "application/wasm" : "application/octet-stream";
    return new Response(files[name], { headers: { "Content-Type": type } });
  };
  const [{ loadPyodide }, { default: createPyodideModule }] = await Promise.all([
    load(files["pyodide.mjs"]), load(files["pyodide.sealed.mjs"]),
  ]);
  const python = await loadPyodide({
    indexURL: "https://sealed.invalid/",
    createPyodideModule,
    lockFileContents: text(files["pyodide-lock.json"]),
    env: { PYTHONHASHSEED: "0" }, // the same order of sets every time
  });
  globalThis.fetch = real;
  const driver = python.toPy({ __name__: "sandbox" });
  python.runPython(text(files["sandbox.py"]), { globals: driver });
  return driver.get("run");
}

let run;
onmessage = async ({ data }) => {
  try {
    if (data.files) {
      run = await start(data.files);
      send({ ready: true });
    } else {
      run(data.request, (report) => postMessage(report));
      send({ finished: true });
    }
  } catch (error) {
    send({ died: String(error).slice(-300) });
  }
};

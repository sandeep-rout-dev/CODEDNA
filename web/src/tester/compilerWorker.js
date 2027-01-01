// Runs inside the sealed area: one worker with a compiler, for C and C++ or for Java, for many programs. First message: {files},
// answered by {"ready": true}. Then {request}, answered by the compiled program as bytes, or by JSON that says why
// there is none. It only reads students' programs and never runs one.

const send = (message) => postMessage(JSON.stringify(message));

/** The pieces are one gzip file; inside it is a line with names and lengths, then the files. */
async function unpack(pieces) {
  // Not from a Blob, because Safari can't read one in an area without an origin.
  const stream = new ReadableStream({
    start(to) {
      for (const piece of pieces) to.enqueue(piece);
      to.close();
    },
  });
  const whole = new Uint8Array(await new Response(stream.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  let from = whole.indexOf(10) + 1;
  const found = {};
  for (const [name, length] of JSON.parse(new TextDecoder().decode(whole.subarray(0, from)))) found[name] = whole.subarray(from, (from += length));
  return found;
}

async function start(files) {
  const number = (name) => Number(/-(\d+)\.gz$/.exec(name)?.[1] ?? -1);
  const names = Object.keys(files).filter((n) => number(n) >= 0).sort((a, b) => number(a) - number(b));
  const inside = await unpack(names.map((n) => files[n]));
  // The compiler asks for its files by address, and has to find this fetch when it is loaded.
  globalThis.fetch = async (address) => {
    const name = String(address?.href ?? address).split("/").at(-1);
    if (!inside[name]) throw new Error(`Not handed over: ${name}`);
    const bytes = inside[name];
    return new Response(bytes, { headers: { "Content-Type": name.endsWith(".wasm") ? "application/wasm" : "application/octet-stream", "Content-Length": String(bytes.length) } });
  };
  const compiler = await import("data:text/javascript;charset=utf-8," + encodeURIComponent(new TextDecoder().decode(files[Object.keys(files).find((n) => n.endsWith(".mjs"))])));
  return compiler.start(inside);
}

let compile;
onmessage = async ({ data }) => {
  try {
    if (data.files) {
      compile = await start(data.files);
      send({ ready: true });
    } else {
      const made = await compile(JSON.parse(data.request));
      if (made instanceof Uint8Array) postMessage(made);
      else send({ problem: made });
    }
  } catch (error) {
    send({ died: String(error).slice(-300) });
  }
};

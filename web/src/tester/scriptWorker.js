// Runs inside the sealed area: one worker for one student's JavaScript or TypeScript. The messages are those
// of sealedWorker.js. script-runner.mjs is src/tester/script in one file; it runs the program in QuickJS.

const send = (message) => postMessage(JSON.stringify(message));

let run;
onmessage = async ({ data }) => {
  try {
    if (data.files) {
      const code = new TextDecoder().decode(data.files["script-runner.mjs"]);
      const { start } = await import("data:text/javascript;charset=utf-8," + encodeURIComponent(code));
      run = await start(data.files["quickjs.wasm"]);
      send({ ready: true });
    } else {
      await run(data.request, (report) => postMessage(report));
      send({ finished: true });
    }
  } catch (error) {
    send({ died: String(error).slice(-300) });
  }
};

// Runs inside the sealed area: one worker for one student's compiled C or C++ program. The messages are those of
// sealedWorker.js, and the program comes as bytes with the request. native-runner.mjs is src/tester/native/runner.js.

const send = (message) => postMessage(JSON.stringify(message));

let start;
onmessage = async ({ data }) => {
  try {
    if (data.files) {
      ({ start } = await import("data:text/javascript;charset=utf-8," + encodeURIComponent(new TextDecoder().decode(data.files["native-runner.mjs"]))));
      send({ ready: true });
    } else {
      start(data.program)(data.request, (report) => postMessage(report));
      send({ finished: true });
    }
  } catch (error) {
    send({ died: String(error).slice(-300) });
  }
};

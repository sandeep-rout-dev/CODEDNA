// Runs inside the sealed area: one worker for one student's compiled program in C, C++ or Java. The messages are those of
// sealedWorker.js, and the program comes as bytes with the request. The runner is src/tester/native/runner.js or src/tester/java/runner.js.

const send = (message) => postMessage(JSON.stringify(message));

let start;
onmessage = async ({ data }) => {
  try {
    if (data.files) {
      ({ start } = await import("data:text/javascript;charset=utf-8," + encodeURIComponent(new TextDecoder().decode(Object.values(data.files)[0]))));
      send({ ready: true });
    } else {
      await start(data.program)(data.request, (report) => postMessage(report));
      send({ finished: true });
    }
  } catch (error) {
    send({ died: String(error).slice(-300) });
  }
};

// Runs one request on the runner for JavaScript and TypeScript, as `python sandbox.py` does for Python: the
// request comes from standard input and each report is a line. Used by build_sample.py.
import { readFileSync } from "node:fs";
import { QUICKJS, scriptRunner } from "./script-runner.mjs";

const { start } = await import(`data:text/javascript;base64,${Buffer.from(await scriptRunner()).toString("base64")}`);
await (await start(readFileSync(QUICKJS)))(readFileSync(0, "utf8"), (report) => console.log(report));

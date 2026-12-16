const readline = require("readline");

const screen = readline.createInterface({ input: process.stdin });
let count = 0;
let mean = 0;
let range = null;
const grades = { pass: 0, fail: 0 };

screen.on("line", (line) => {
  const mark = parseInt(line, 10);
  if (Number.isNaN(mark)) return;
  count += 1;
  mean += (mark - mean) / count;
  range = range ? [Math.min(range[0], mark), Math.max(range[1], mark)] : [mark, mark];
  grades[mark < 40 ? "fail" : "pass"] += 1;
});

screen.on("close", () => {
  if (!range) return console.error("No marks given");
  console.table({ average: mean, lowest: range[0], highest: range[1], passed: grades.pass });
});

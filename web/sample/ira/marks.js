const text = require("fs").readFileSync(0, "utf8");
const marks = text.split(/\s+/).filter((part) => part !== "").map(Number);

const average = marks.reduce((sum, mark) => sum + mark, 0) / marks.length;
console.log(`Average: ${average.toFixed(2)}`);
console.log(`Highest: ${Math.max(...marks)}`);
console.log(`Lowest: ${Math.min(...marks)}`);
console.log(`Passed: ${marks.filter((mark) => mark >= 40).length}`);

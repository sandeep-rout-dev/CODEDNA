"""Programs that the sealed area and normal Python must run identically.

    python web/tests/tester/programs.py

Writes programs.json: every program with the results of sandbox.py in normal Python. Run it
again after any change to the driver.
"""

import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DRIVER = HERE.parents[2] / "engine" / "codedna" / "sandbox.py"
MARKS = ["5\n10 20 30 40 50\n", "1\n7\n", "0\n\n"]

# name: (kind, tests, files); the first file starts the program
PROGRAMS = {
    "prompts and formatting": ("program", MARKS, {"main.py": """\
n = int(input("How many? "))
marks = list(map(int, input("Marks: ").split()))
if not marks:
    print("No marks")
else:
    print(f"Average: {sum(marks) / n:.2f}")
    print("Highest:", max(marks), end=" - ")
    print("Lowest:", min(marks))
"""}),
    "everything at once": ("program", MARKS, {"main.py": """\
import sys
from collections import Counter
words = sys.stdin.read().split()
for word, count in sorted(Counter(words).items()):
    print(word, count)
"""}),
    "open(0) and exit": ("program", MARKS, {"main.py": """\
data = [line.strip() for line in open(0)]
print(len(data), data[-1:])
exit()
print("never")
"""}),
    "several files": ("program", MARKS, {"main.py": """\
import tools
from queue import Line
from parts.shapes import area
line = Line()
line.add(int(input()))
print(tools.double(line.take()), area(3), tools.calls)
""", "tools.py": "calls = []\ndef double(x):\n    calls.append(x)\n    return 2 * x\n",
     "queue.py": "class Line:\n    def __init__(self): self.x = []\n    def add(self, x): self.x.append(x)\n"
                 "    def take(self): return self.x.pop(0)\n",
     "parts/shapes.py": "def area(r):\n    return round(3.14159 * r ** 2, 3)\n"}),
    "random numbers": ("program", ["", ""], {"main.py": """\
import random
print(random.randint(1, 10**6), random.random(), random.sample(range(100), 5))
"""}),
    "errors": ("program", ["5", "x", "0", ""], {"main.py": """\
import helper
n = int(input())
print("before")
print(helper.divide(10, n))
[1, 2][n]
""", "helper.py": "def divide(a, b):\n    return a / b\n"}),
    "a mistake in the code": ("program", ["1"], {"main.py": "x = 5\nif x > 3\n    print(x)\n"}),
    "a package that isn't there": ("program", ["1"], {"main.py": "import numpy as np\nprint(np.ones(3))\n"}),
    "big numbers, text and Unicode": ("program", ["30", "é ß 😀"], {"main.py": """\
import math
s = input()
print(math.factorial(int(s)) if s.isdigit() else s.upper().center(12, "*"), 0.1 + 0.2, 2 ** 0.5)
"""}),
    "a function": ("function", ["average([10, 20, 30])", "average([])", "average(3)", "median([1])"],
                   {"main.py": "def average(marks):\n    return sum(marks) / len(marks)\n"}),
    "functions and what they give": ("function",
        ["order([3, 1, 2])", "show(5)", "pair(1, b=2)", "table()", "letters('banana')", "nothing([1])"],
        {"main.py": """\
def order(x): x.sort()
def show(x): print(x * 2)
def pair(a, b): return a, b
def table(): return {"z": 1.5, "a": [None, True]}
def letters(s): return set(s)
def nothing(x): return None
n = int(input("n: "))
"""}),
    "classes and recursion": ("program", ["6\n5 3 8 1 4 9\n"], {"main.py": """\
from dataclasses import dataclass
@dataclass
class Node:
    value: int
    left: "Node" = None
    right: "Node" = None
def insert(node, value):
    if node is None: return Node(value)
    if value < node.value: node.left = insert(node.left, value)
    else: node.right = insert(node.right, value)
    return node
def walk(node):
    return walk(node.left) + [node.value] + walk(node.right) if node else []
input()
root = None
for v in map(int, input().split()): root = insert(root, v)
print(*walk(root), sep=" < ")
print(root.left)
"""}),
}  # fmt: skip


def results():
    out = []
    for name, (kind, tests, files) in PROGRAMS.items():
        files = [{"path": p, "text": t} for p, t in files.items()]
        request = {"files": files, "main": files[0]["path"], "kind": kind, "tests": tests, "outputLimit": 64_000}
        done = subprocess.run([sys.executable, "-I", str(DRIVER)], check=True, capture_output=True,
                              input=json.dumps(request).encode())  # fmt: skip
        reports = [json.loads(line) for line in done.stdout.decode().splitlines()]
        cases = [{k: v for k, v in r.items() if k != "case"} for r in reports if "case" in r]
        out.append({"name": name, "kind": kind, "tests": tests, "files": files, "cases": cases})
    return out


if __name__ == "__main__":
    text = json.dumps(results(), indent=1, ensure_ascii=False) + "\n"
    (HERE / "programs.json").write_text(text, encoding="utf-8", newline="\n")

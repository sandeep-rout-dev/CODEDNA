"""Make the fixed class that the browser and the normal engine must score identically.

    python web/scripts/build_parity.py

Writes web/tests/parity/corpus.json (the class) and expected.json (the normal engine's
answer). Run it again after any change to the engine's scoring.
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "engine"), str(ROOT / "engine" / "tests")]

from newer_samples import NEWER, WIDE  # noqa: E402
from samples import SAMPLES  # noqa: E402

from codedna import web  # noqa: E402

OUT = ROOT / "web" / "tests" / "parity"
ENDING = {"c": "c", "cpp": "cpp", "java": "java", "javascript": "js", "python": "py"}
NEWER_ENDING = {"typescript": "ts", "tsx": "tsx", "csharp": "cs", "go": "go", "php": "php", "kotlin": "kt"}
DEEP = 400  # nested brackets: deep enough to strain a browser's stack

# Five more tasks: helper functions, accents and emoji, branches, a search, deep nesting.
MORE = {
    "c": [
        """#include <stdio.h>
#define REP(i, n) for (int i = 0; i < n; i++)
static int total(const int *v, int n) { int t = 0; REP(i, n) t += v[i]; return t; }
static int best(const int *v, int n) { int b = v[0]; REP(i, n) if (v[i] > b) b = v[i]; return b; }
int main(void) {
  int v[100], n;
  scanf("%d", &n);
  REP(i, n) scanf("%d", &v[i]);
  printf("%d %d\\n", total(v, n), best(v, n));
  return 0;
}
""",
        """#include <stdio.h>
/* Grüße für Zoë 😀 */
int main(void) {
  char name[50];
  scanf("%49s", name);
  printf("¡Olá, %s! 你好 😀\\n", name); /* après */
  for (int i = 0; i < 3; i++) printf("é%d\\n", i);
  return 0;
}
""",
        """#include <stdio.h>
int main(void) {
  int mark;
  while (scanf("%d", &mark) == 1) {
    switch (mark / 10) {
      case 10: case 9: puts("A"); break;
      case 8: puts("B"); break;
      case 7: puts("C"); break;
      default: puts("F");
    }
  }
  return 0;
}
""",
        """int find(const int *a, int n, int x) {
  int lo = 0, hi = n - 1;
  while (lo <= hi) {
    int mid = lo + (hi - lo) / 2;
    if (a[mid] == x) return mid;
    if (a[mid] < x) lo = mid + 1; else hi = mid - 1;
  }
  return -1;
}
""",
        "int main(void) { int x = " + "(" * DEEP + "1" + ")" * DEEP + "; return x; }\n",
    ],
    "cpp": [
        """#include <iostream>
#include <vector>
using namespace std;
int total(const vector<int>& v) { int t = 0; for (int x : v) t += x; return t; }
int best(const vector<int>& v) { int b = v[0]; for (int x : v) if (x > b) b = x; return b; }
int main() {
  int n; cin >> n;
  vector<int> v(n);
  for (auto& x : v) cin >> x;
  cout << total(v) << " " << best(v) << endl;
}
""",
        """#include <iostream>
#include <string>
// Grüße für Zoë 😀
int main() {
  std::string name;
  std::cin >> name;
  std::cout << "¡Olá, " << name << "! 你好 😀" << std::endl; // après
  for (int i = 0; i < 3; ++i) std::cout << "é" << i << "\\n";
}
""",
        """#include <iostream>
int main() {
  int mark;
  while (std::cin >> mark) {
    if (mark >= 90) std::cout << "A\\n";
    else if (mark >= 80) std::cout << "B\\n";
    else if (mark >= 70) std::cout << "C\\n";
    else std::cout << "F\\n";
  }
}
""",
        """#include <vector>
template <typename T>
int find(const std::vector<T>& a, const T& x) {
  int lo = 0, hi = static_cast<int>(a.size()) - 1;
  while (lo <= hi) {
    int mid = lo + (hi - lo) / 2;
    if (a[mid] == x) return mid;
    if (a[mid] < x) lo = mid + 1; else hi = mid - 1;
  }
  return -1;
}
""",
        "int main() { int x = " + "(" * DEEP + "1" + ")" * DEEP + "; return x; }\n",
    ],
    "java": [
        """import java.util.*;
public class Main {
  static int total(int[] v) { int t = 0; for (int x : v) t += x; return t; }
  static int best(int[] v) { int b = v[0]; for (int x : v) if (x > b) b = x; return b; }
  public static void main(String[] args) {
    Scanner in = new Scanner(System.in);
    int[] v = new int[in.nextInt()];
    for (int i = 0; i < v.length; i++) v[i] = in.nextInt();
    System.out.println(total(v) + " " + best(v));
  }
}
""",
        """import java.util.Scanner;
// Grüße für Zoë 😀
class Hello {
  public static void main(String[] args) {
    String name = new Scanner(System.in).next();
    System.out.println("¡Olá, " + name + "! 你好 😀"); // après
    for (int i = 0; i < 3; i++) System.out.println("é" + i);
  }
}
""",
        """import java.util.Scanner;
class Grade {
  public static void main(String[] args) {
    Scanner in = new Scanner(System.in);
    while (in.hasNextInt()) {
      int mark = in.nextInt();
      switch (mark / 10) {
        case 10: case 9: System.out.println("A"); break;
        case 8: System.out.println("B"); break;
        case 7: System.out.println("C"); break;
        default: System.out.println("F");
      }
    }
  }
}
""",
        """class Search {
  static int find(int[] a, int x) {
    int lo = 0, hi = a.length - 1;
    while (lo <= hi) {
      int mid = (lo + hi) >>> 1;
      if (a[mid] == x) return mid;
      if (a[mid] < x) lo = mid + 1; else hi = mid - 1;
    }
    return -1;
  }
}
""",
        "class Deep { int x = " + "(" * DEEP + "1" + ")" * DEEP + "; }\n",
    ],
    "javascript": [
        """const total = (v) => v.reduce((t, x) => t + x, 0);
function best(v) { let b = v[0]; for (const x of v) if (x > b) b = x; return b; }
const lines = require("fs").readFileSync(0, "utf8").split("\\n");
const v = lines[1].split(" ").map(Number);
console.log(total(v), best(v));
""",
        """// Grüße für Zoë 😀
const name = require("fs").readFileSync(0, "utf8").trim();
console.log(`¡Olá, ${name}! 你好 😀`); // après
for (let i = 0; i < 3; i++) console.log("é" + i);
""",
        """const marks = require("fs").readFileSync(0, "utf8").split(/\\s+/).map(Number);
for (const mark of marks) {
  if (mark >= 90) console.log("A");
  else if (mark >= 80) console.log("B");
  else if (mark >= 70) console.log("C");
  else console.log("F");
}
""",
        """function find(a, x) {
  let lo = 0, hi = a.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (a[mid] === x) return mid;
    if (a[mid] < x) lo = mid + 1; else hi = mid - 1;
  }
  return -1;
}
""",
        "const x = " + "(" * DEEP + "1" + ")" * DEEP + ";\n",
    ],
    "python": [
        """def total(values):
    t = 0
    for v in values:
        t += v
    return t


def best(values):
    b = values[0]
    for v in values:
        if v > b:
            b = v
    return b


n = int(input())
marks = [int(x) for x in input().split()]
print(total(marks), best(marks))
""",
        """# Grüße für Zoë 😀
name = input()
print(f"¡Olá, {name}! 你好 😀")  # après
for i in range(3):
    print("é" + str(i))
""",
        """import sys

for line in sys.stdin:
    mark = int(line)
    if mark >= 90:
        print("A")
    elif mark >= 80:
        print("B")
    elif mark >= 70:
        print("C")
    else:
        print("F")
""",
        """def find(a, x):
    lo, hi = 0, len(a) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if a[mid] == x:
            return mid
        if a[mid] < x:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
""",
        "x = " + "(" * DEEP + "1" + ")" * DEEP + "\n",
    ],
}


def build():
    people = []
    everyone = [(language, ending, [s[language] for s in SAMPLES.values()] + MORE[language])
                for language, ending in ENDING.items()]
    everyone += [(language, ending, [s[language] for s in NEWER.values()] + [WIDE[language]])
                 for language, ending in NEWER_ENDING.items()]
    for language, ending, programs in everyone:
        for i, text in enumerate(programs):
            if i % 4 == 2:
                text = text.replace("\n", "\r\n")
            people.append({"name": f"{language}-{i}", "submittedAt": None,
                           "files": [{"path": f"main.{ending}", "text": text}]})  # fmt: skip
    return people


def analyse(people):
    web.load([web.prepare_slice(json.dumps({"submissions": people, "starter": []}))])
    return json.loads(web.finish([web.compare_range(0, 10**9)]))


def main():
    people = build()
    expected = analyse(people)
    assert not expected["failed"], expected["failed"]
    OUT.mkdir(parents=True, exist_ok=True)
    for name, value in (("corpus", people), ("expected", expected)):
        text = json.dumps(value, ensure_ascii=False, indent=1)
        (OUT / f"{name}.json").write_text(text + "\n", encoding="utf8", newline="\n")
    print(len(people), "programs,", len(expected["pairs"]), "pairs,",
          len(expected["details"]), "explained")  # fmt: skip


if __name__ == "__main__":
    main()

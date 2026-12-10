"""Small programs for the task "read n, then n integers; print their sum".

All of these are our own code, so the tests may run them with a trusted local runner.
"""

SUM = {
    "python": "n = int(input())\nxs = list(map(int, input().split()))\nprint(sum(xs))\n",
    "c": """#include <stdio.h>
int main(void) { int n; long long s = 0, x; scanf("%d", &n);
  for (int i = 0; i < n; i++) { scanf("%lld", &x); s += x; } printf("%lld\\n", s); return 0; }
""",
    "cpp": """#include <iostream>
int main() { int n; long long s = 0, x; std::cin >> n;
  for (int i = 0; i < n; i++) { std::cin >> x; s += x; } std::cout << s << std::endl; }
""",
    "java": """import java.util.*;
public class Summer { public static void main(String[] a) { Scanner in = new Scanner(System.in);
  int n = in.nextInt(); long s = 0; for (int i = 0; i < n; i++) s += in.nextLong();
  System.out.println(s); } }
""",
    "javascript": """const data = require("fs").readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);
const n = data[0]; let s = 0; for (let i = 1; i <= n; i++) s += data[i]; console.log(s);
""",
}

# The same mistake in two languages: the last number is skipped.
SKIPS_LAST = {
    "python": "n = int(input())\nxs = list(map(int, input().split()))\nprint(sum(xs[:-1]))\n",
    "cpp": """#include <iostream>
int main() { int n; long long s = 0, x; std::cin >> n;
  for (int i = 0; i < n; i++) { std::cin >> x; if (i < n - 1) s += x; } std::cout << s << "\\n"; }
""",
}

# A different mistake: one too many.
PLUS_ONE = "n = int(input())\nxs = list(map(int, input().split()))\nprint(sum(xs) + 1)\n"

FOREVER = "while True:\n    pass\n"
FLOOD = "while True:\n    print('x' * 1000)\n"
CRASH = "xs = []\nprint(xs[1])\n"
BROKEN_C = "int main( { return 0; }\n"

INPUTS = ["3\n1 2 3\n", "1\n5\n", "4\n-1 -2 -3 10\n"]
EXPECTED = ["6", "5", "4"]

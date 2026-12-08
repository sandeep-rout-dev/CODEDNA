"""The same three algorithms, each written idiomatically in five languages."""

SAMPLES = {
    "gcd": {
        "c": """#include <stdio.h>
int gcd(int a, int b) { while (b != 0) { int t = a % b; a = b; b = t; } return a; }
int main(void) { int x, y; scanf("%d %d", &x, &y); printf("%d\\n", gcd(x, y)); return 0; }
""",
        "cpp": """#include <iostream>
using namespace std;
int gcd(int a, int b) { while (b != 0) { int t = a % b; a = b; b = t; } return a; }
int main() { int x, y; cin >> x >> y; cout << gcd(x, y) << endl; return 0; }
""",
        "java": """import java.util.Scanner;
public class Main {
  static int gcd(int a, int b) { while (b != 0) { int t = a % b; a = b; b = t; } return a; }
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int x = sc.nextInt(); int y = sc.nextInt();
    System.out.println(gcd(x, y));
  }
}
""",
        "python": """def gcd(p, q):
    while q != 0:
        r = p % q
        p = q
        q = r
    return p

if __name__ == "__main__":
    x = int(input())
    y = int(input())
    print(gcd(x, y))
""",
        "javascript": """function gcd(a, b) { while (b !== 0) { const t = a % b; a = b; b = t; } return a; }
const x = Number(prompt()); const y = Number(prompt());
console.log(gcd(x, y));
""",
    },
    "bubble": {
        "c": """void sort(int a[], int n) {
  for (int i = 0; i < n; i++) {
    for (int j = 0; j < n - i - 1; j++) {
      if (a[j] > a[j+1]) { int t = a[j]; a[j] = a[j+1]; a[j+1] = t; }
    }
  }
}
""",
        "cpp": """#include <vector>
void bubble(std::vector<int>& a) {
  int n = a.size();
  for (int i = 0; i < n; ++i)
    for (int j = 0; j < n - i - 1; ++j)
      if (a[j] > a[j+1]) std::swap(a[j], a[j+1]);
}
""",
        "java": """class S { static void bubble(int[] a) {
  int n = a.length;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n - i - 1; j++)
      if (a[j] > a[j+1]) { int t = a[j]; a[j] = a[j+1]; a[j+1] = t; }
} }
""",
        "python": """def bubble(items):
    n = len(items)
    for i in range(n):
        for j in range(n - i - 1):
            if items[j] > items[j + 1]:
                items[j], items[j + 1] = items[j + 1], items[j]
""",
        "javascript": """function bubble(a) {
  const n = a.length;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n - i - 1; j++) {
      if (a[j] > a[j+1]) { [a[j], a[j+1]] = [a[j+1], a[j]]; }
    }
  }
}
""",
    },
    "search": {
        "c": """int find(int a[], int n, int key) {
  int lo = 0, hi = n - 1;
  while (lo <= hi) {
    int mid = (lo + hi) / 2;
    if (a[mid] == key) return mid;
    else if (a[mid] < key) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}
""",
        "cpp": """#include <vector>
int find(const std::vector<int>& a, int key) {
  int lo = 0; int hi = (int)a.size() - 1;
  while (lo <= hi) {
    int mid = (lo + hi) / 2;
    if (a[mid] == key) { return mid; }
    else if (a[mid] < key) { lo = mid + 1; }
    else { hi = mid - 1; }
  }
  return -1;
}
""",
        "java": """class B { int find(int[] a, int key) {
  int lo = 0, hi = a.length - 1;
  while (lo <= hi) {
    int mid = (lo + hi) / 2;
    if (a[mid] == key) return mid;
    if (a[mid] < key) lo = mid + 1; else hi = mid - 1;
  }
  return -1;
} }
""",
        "python": """def find(xs, key):
    lo = 0
    hi = len(xs) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if xs[mid] == key:
            return mid
        elif xs[mid] < key:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
""",
        "javascript": """const find = (a, key) => {
  let lo = 0, hi = a.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (a[mid] === key) return mid;
    else if (a[mid] < key) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
};
""",
    },
}

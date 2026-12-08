"""Idiomatic translations written after the rules were fixed. Run: python tests/blind_check.py

This reports scores; it is not a pass/fail test. Do not tune the IR against it.
"""

import sys
from difflib import SequenceMatcher
from itertools import combinations
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1]))
from codedna import normalise

PROGRAMS = {
    "sieve": {
        "cpp": """int main(){int n;cin>>n;vector<bool> p(n+1,true);for(int i=2;i*i<=n;i++){
          if(p[i]){for(int j=i*i;j<=n;j+=i)p[j]=false;}}
          for(int i=2;i<=n;i++)if(p[i])cout<<i<<" ";}""",
        "python": """n = int(input())
p = [True] * (n + 1)
i = 2
while i * i <= n:
    if p[i]:
        for j in range(i * i, n + 1, i):
            p[j] = False
    i += 1
print(*[k for k in range(2, n + 1) if p[k]])
""",
    },
    "wordcount": {
        "java": """class W{static Map<String,Integer> count(String s){
          Map<String,Integer> m=new HashMap<>();
          for(String w:s.split(" ")){ if(m.containsKey(w)) m.put(w,m.get(w)+1); else m.put(w,1);}
          return m;}}""",
        "python": """def count(s):
    m = {}
    for w in s.split():
        m[w] = m.get(w, 0) + 1
    return m
""",
    },
    "sum_evens": {
        "cpp": """int f(vector<int> a){int s=0;for(int x:a){if(x%2==0)s+=x*x;}return s;}""",
        "python": """def f(a):
    return sum(x * x for x in a if x % 2 == 0)
""",
    },
    "fib_memo": {
        "javascript": """const memo={};function fib(n){if(n<=1)return n;if(memo[n])return memo[n];
          memo[n]=fib(n-1)+fib(n-2);return memo[n];}console.log(fib(30));""",
        "python": """memo = {}
def fib(n):
    if n in memo:
        return memo[n]
    if n < 2:
        return n
    memo[n] = fib(n - 1) + fib(n - 2)
    return memo[n]
print(fib(30))
""",
    },
}


def score(a, b):
    return SequenceMatcher(None, a, b, autojunk=False).ratio()


dna = {
    (name, lang): [t.kind for t in normalise(src, lang).tokens]
    for name, versions in PROGRAMS.items()
    for lang, src in versions.items()
}
for (n1, l1), (n2, l2) in combinations(dna, 2):
    if n1 == n2:
        print(f"same       {n1:10} {l1:>10} / {l2:10} {score(dna[n1, l1], dna[n2, l2]):.2f}")
worst = sorted(
    ((score(dna[x], dna[y]), x, y) for x, y in combinations(dna, 2) if x[0] != y[0]), reverse=True
)
for value, x, y in worst[:4]:
    print(f"different  {x} / {y} {value:.2f}")

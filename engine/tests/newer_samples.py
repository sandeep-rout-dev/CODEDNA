"""The programs of samples.py, written as people write them in the languages of dialects.py."""

NEWER = {
    "gcd": {
        "typescript": """function gcd(a: number, b: number): number {
  while (b !== 0) { const t: number = a % b; a = b; b = t; }
  return a;
}
const x: number = Number(prompt()); const y = Number(prompt()) as number;
console.log(gcd(x, y));
""",
        "csharp": """using System;
class Program {
  static int Gcd(int a, int b) { while (b != 0) { int t = a % b; a = b; b = t; } return a; }
  static void Main(string[] args) {
    int x = int.Parse(Console.ReadLine()); int y = Convert.ToInt32(Console.ReadLine());
    Console.WriteLine(Gcd(x, y));
  }
}
""",
        "go": """package main

import "fmt"

func gcd(a, b int) int {
	for b != 0 {
		t := a % b
		a = b
		b = t
	}
	return a
}

func main() {
	var x, y int
	fmt.Scan(&x, &y)
	fmt.Println(gcd(x, y))
}
""",
        "php": """<html><body>
<?php
function gcd($a, $b) { while ($b != 0) { $t = $a % $b; $a = $b; $b = $t; } return $a; }
$x = intval(readline()); $y = (int) fgets(STDIN);
echo gcd($x, $y), PHP_EOL;
?>
</body></html>
""",
        "kotlin": """fun gcd(p: Int, q: Int): Int {
    var a = p
    var b = q
    while (b != 0) { val t = a % b; a = b; b = t }
    return a
}
fun main() {
    val x = readLine()!!.toInt()
    val y = readln().toInt()
    println(gcd(x, y))
}
""",
    },
    "bubble": {
        "typescript": """function bubble(a: number[]): void {
  const n = a.length;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n - i - 1; j++) {
      if (a[j] > a[j + 1]) { [a[j], a[j + 1]] = [a[j + 1], a[j]]; }
    }
  }
}
""",
        "csharp": """public class S { public static void Bubble(int[] a) {
  int n = a.Length;
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n - i - 1; j++)
      if (a[j] > a[j + 1]) { (a[j], a[j + 1]) = (a[j + 1], a[j]); }
} }
""",
        "go": """package main

func bubble(a []int) {
	n := len(a)
	for i := 0; i < n; i++ {
		for j := 0; j < n-i-1; j++ {
			if a[j] > a[j+1] {
				a[j], a[j+1] = a[j+1], a[j]
			}
		}
	}
}
""",
        "php": """<?php
function bubble(array &$a) {
  $n = count($a);
  for ($i = 0; $i < $n; $i++) {
    for ($j = 0; $j < $n - $i - 1; $j++) {
      if ($a[$j] > $a[$j + 1]) { [$a[$j], $a[$j + 1]] = [$a[$j + 1], $a[$j]]; }
    }
  }
}
""",
        "kotlin": """fun bubble(a: IntArray) {
    val n = a.size
    for (i in 0 until n) {
        for (j in 0 until n - i - 1) {
            if (a[j] > a[j + 1]) { val t = a[j]; a[j] = a[j + 1]; a[j + 1] = t }
        }
    }
}
""",
    },
    "search": {
        "typescript": """const find = (a: readonly number[], key: number): number => {
  let lo = 0, hi = a.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (a[mid] === key) return mid;
    else if (a[mid]! < key) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
};
""",
        "csharp": """class B { int Find(List<int> a, int key) {
  int lo = 0, hi = a.Count - 1;
  while (lo <= hi) {
    int mid = (lo + hi) / 2;
    if (a[mid] == key) return mid;
    else if (a[mid] < key) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
} }
""",
        "go": """package main

func find(a []int, key int) int {
	lo, hi := 0, len(a)-1
	for lo <= hi {
		mid := (lo + hi) / 2
		if a[mid] == key {
			return mid
		} else if a[mid] < key {
			lo = mid + 1
		} else {
			hi = mid - 1
		}
	}
	return -1
}
""",
        "php": """<?php
function find($a, $key) {
  $lo = 0; $hi = count($a) - 1;
  while ($lo <= $hi) {
    $mid = intval(($lo + $hi) / 2);
    if ($a[$mid] == $key) return $mid;
    elseif ($a[$mid] < $key) $lo = $mid + 1;
    else $hi = $mid - 1;
  }
  return -1;
}
""",
        "kotlin": """fun find(a: List<Int>, key: Int): Int {
    var lo = 0
    var hi = a.size - 1
    while (lo <= hi) {
        val mid = (lo + hi) / 2
        if (a[mid] == key) return mid
        else if (a[mid] < key) lo = mid + 1
        else hi = mid - 1
    }
    return -1
}
""",
    },
}
for _by_language in NEWER.values():
    _by_language["tsx"] = _by_language["typescript"]

# One program for each language that uses most of its syntax. They mean nothing.
WIDE = {
    "typescript": r"""import { a } from "b";
interface A { x: number }
type T = string | number;
enum E { X, Y = 2 }
abstract class C<T> extends B implements A { private x: number = 1; readonly y?: string; constructor(private a: number, public b = 2) { super(); this.x = a; } get z(): number { return this.x; } abstract q(): void; static f<U>(a: U[], b?: number, ...r: string[]): void { const n = <number>b; const m = (b as unknown) as number; const k = b!.toFixed(); } }
function g({ a, b }: P, [c]: number[]): asserts a is string { }
function over(a: string): void;
const h = async (x: number): Promise<number> => x * 2;
declare module "x" { }
namespace N { export const v = 1; }
const arr: Array<number> = new Array<number>(5); const s = x satisfies T;
let u = foo<number>(3);
export default g;
for (const v of arr) { console.log(`${v} hi`); }
""",
    "csharp": r"""using System; using System.Collections.Generic; using System.Linq;
namespace N { public class A : B {
  public int P { get; set; }
  private List<int> xs = new List<int>();
  public A(int p) { P = p; }
  int F(int[] a) => a.Length;
  void G() {
    var d = new Dictionary<string, int>(); d["k"] = 1; d["k"] += 2;
    foreach (var v in xs) { if (v > 1 && d.ContainsKey("k")) xs.Add(v); else continue; }
    for (int i = 0, j = 1; i < xs.Count; i++) { (xs[i], xs[j]) = (xs[j], xs[i]); }
    int[] arr = new int[10]; int[] b = {1,2}; int[] c = new[] {1,2};
    do { this.P--; } while (P > 0);
    switch (P) { case 1: case 2: Console.Write("x"); break; default: P = 1; break; }
    var s = P switch { 1 => "a", _ => "b" };
    string t = $"hello {P} {arr[0]}"; var u = P > 1 ? 1 : 2;
    try { throw new Exception("e"); } catch (Exception e) { } finally { P = 0; }
    var q = xs.Where(x => x > 1).Select(x => x * 2).ToList(); xs.ForEach(x => Console.WriteLine(x)); xs.Sort(); int k = (int)2.5; bool o = !true; int? m = d?.Count ?? -1;
    using (var r = new StreamReader("f")) { } lock (this) { } object z = null; if (z is string w) { }
    foreach (var (kk, vv) in d) { } int L(int n) { return n; }
  } } }
""",
    "go": r"""package main
import ("fmt"; "sort")
type P struct { x, y int }
type S interface { Area() float64 }
func (p *P) Area(k int) (int, error) { return p.x * k, nil }
func f(xs []int, m map[string]int) {
	a := make([]int, 10); b := []int{1, 2}; var c [5]int; d := map[string]int{"a": 1}
	for i := 0; i < len(xs); i++ { xs[i], xs[i+1] = xs[i+1], xs[i]; a[i] += 2 }
	for i, v := range xs { if v > 1 && i > 0 { b = append(b, v) } else if v < 0 { continue } else { break } }
	for _, v := range xs { fmt.Printf("%d", v) }
	for range xs { }
	for { break }
	for i := range 10 { c[i] = 1 }
	if v, ok := m["k"]; ok { fmt.Println(v) }
	switch x := 3; x { case 1, 2: fmt.Println("a"); default: fmt.Println("b") }
	switch { case len(xs) > 1: return }
	p := &P{x: 1, y: 2}; p.x++; g := func(n int) int { return n * 2 }; g(1)
	sort.Ints(xs); go g(2); defer g(3); q := float64(3) + *(&p.x)
	const Z = 5; var w string = "s"; var ch chan int; ch <- 1; <-ch; s := xs[1:3]; _ = q; _ = w; _ = s; _ = d
	if err := h(); err != nil { panic("x") }
}
""",
    "php": r"""<?php
namespace A\B; use C\D;
class P extends Q implements R { private $x = 1; public int $y; const Z = 3;
  public function __construct($x) { $this->x = $x; parent::__construct(); }
  public static function f(array $a, int ...$r): int { return count($a) + self::Z + strlen("abc"); } }
$a = array(1, 2); $b = [1, 2, 'k' => 3]; $a[] = 5; array_push($a, 6);
for ($i = 0, $n = count($a); $i < $n; $i++) { $a[$i] += 2; $t = $a[$i]; }
foreach ($a as $v) { if ($v > 1 && $v !== 3) { echo "v $v {$b['k']}\n"; } elseif ($v < 0) { continue; } else if ($v == 9) { break; } else { print($v); } }
foreach ($b as $k => $v) { printf("%d", $v); }
foreach ($a as &$v): $v = 1; endforeach; if ($i): $i--; endif;
do { $i--; } while ($i > 0);
switch ($i) { case 1: case 2: echo 1; break; default: $i = 1; }
list($p, $q) = [$q, $p]; [$p, $q] = [$q, $p];
$s = "a" . $b . 'c'; $s .= "x"; $u = $i > 1 ? 1 : 2; $w = $i ?: 3; $z = $i ?? 1; $c = $i <=> 1;
$f = function($x) use ($a) { return $x * 2; }; $g = fn($x) => $x * 2; $o = new P(1); $o->f($a); P::f($a);
$m = array_map(fn($x) => $x * 2, $a); sort($a); if (in_array(1, $a) and isset($b['k'])) {} 
try { throw new Exception("e"); } catch (Exception $e) { } finally { } $r = match($i) { 1, 2 => 'a', default => 'b' };
global $gg; list('a' => $h) = $b; echo <<<E
hi $i
E;
""",
    "kotlin": r"""package a.b
import kotlin.math.max
data class P(val x: Int, var y: Int = 2) : Q(x), R { val z = 1; init { y = 3 }
  constructor(a: Int) : this(a, 1) { y = a }
  fun area(): Int = x * y
  companion object { 
    const val K = 3
  }
}
fun f(xs: IntArray): Int? {
  val a = IntArray(10); val b = mutableListOf(1, 2); val c = arrayOf(1, 2); val d = mapOf("a" to 1)
  for (i in 0 until xs.size) { xs[i] = xs[i + 1]; a[i] += 2 }
  for (i in 0..9) a[i]++
  for (i in 10 downTo 1 step 2) { }
  for (v in xs) { if (v > 1 && m.containsKey("k")) { b.add(v) } else if (v < 0) continue else break }
  for ((i, v) in xs.withIndex()) { print("v $v ${a[i]}") }
  var i = 0; do { i-- } while (i > 0)
  when (i) { 1, 2 -> println("a"); in 3..4 -> i = 1; is Int -> i = 2; else -> { i = 3 } }
  when { i > 1 -> i = 1; else -> i = 2 }
  val s = if (i > 1) "a" else "b"; val t = m["k"] ?: 0; val u = m?.size; val w = i as Int
  val q = xs.filter { it > 1 }.map { x -> x * 2 }; xs.forEach { println(it) }; b.sort(); val g = { n: Int -> n * 2 }
  try { throw Exception("e") } catch (e: Exception) { } finally { }
  if (i !in b || !(i == 1)) { return null }
  repeat(3) { i += it }
  val z = when (i) { 1 -> "a"; else -> "b" }
  val (p, r) = Pair(1, 2); m["k"] = 1; m.put("z", 2); xs.also { }
  return xs.maxOrNull()
}
""",
}
WIDE["tsx"] = "const Page = ({ n }: { n: number }) => <p className=\"a\">{n > 1 ? <b>{n}</b> : null}</p>;\n"

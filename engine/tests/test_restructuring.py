"""Disguises that restructure code: helper functions, throwaway variables, functional
style, recursion, macros and switch fall-through."""

import time

import pytest

from codedna import SourceError, Submission, analyse_batch, compare, normalise, prepare


def dna(src, lang="python", **kw):
    """The program with its helpers expanded (as written, if it has none)."""
    program = normalise(src, lang, **kw)
    return str(program.expanded or program.root)


def folded(src, lang="python"):
    return dna(src, lang, thorough=True)


# ---- helper functions are expanded into their callers -------------------------------

WHOLE = """n = int(input())
while n != 0:
    print(n % 10)
    n = n // 10
"""


def test_extracted_void_helper_is_expanded():
    split = """def reverse(k):
    while k != 0:
        print(k % 10)
        k = k // 10

n = int(input())
reverse(n)
"""
    assert dna(split) == dna(WHOLE)


def test_extracted_expression_helper_is_expanded():
    split = "def last(k):\n    return k % 10\n\n" + WHOLE.replace("n % 10", "last(n)")
    assert dna(split) == dna(WHOLE)


def test_helper_with_statements_before_its_return_is_expanded():
    split = "def f(a, b):\n    h = a * 12 + b\n    h = h * 2\n    return h\nx = g()\ny = g()\nz = f(x, y)\nprint(z, z)\n"
    whole = "x = g()\ny = g()\nh = x * 12 + y\nh = h * 2\nz = h\nprint(z, z)\n"
    assert dna(split) == dna(whole)


def test_helper_that_returns_from_branches_is_expanded():
    split = ("def label(b):\n    if b < 18:\n        return 'low'\n    else:\n        return 'ok'\n"
             "b = g()\nprint(label(b))\n")  # fmt: skip
    whole = "b = g()\nif b < 18:\n    print('low')\nelse:\n    print('ok')\n"
    assert dna(split) == dna(whole)


def test_nested_helpers_are_expanded():
    split = "def a(x):\n    return x + 1\ndef b(x):\n    return a(x) * 2\nprint(b(g()))\n"
    assert dna(split) == dna("print((g() + 1) * 2)\n")


def test_the_program_as_written_is_kept_next_to_the_expanded_one():
    program = normalise("def f(x):\n    return x + 1\nprint(f(g()))\n", "python")
    assert "FUNC" in str(program.root) and "FUNC" not in str(program.expanded)
    assert normalise("print(g())\n", "python").expanded is None


def test_the_stronger_of_the_two_comparisons_counts():
    split = "def reverse(k):\n    while k != 0:\n        print(k % 10)\n        k = k // 10\n\nn = int(input())\nreverse(n)\n"
    a, b = prepare(normalise(split, "python")), prepare(normalise(WHOLE, "python"))
    assert compare(a, b).expanded and compare(a, b).score == pytest.approx(1.0)
    assert not compare(a, a).expanded and compare(a, a).score == pytest.approx(1.0)


def test_java_static_helper_matches_code_written_in_main():
    split = """class A { static int twice(int x) { return x * 2; }
      public static void main(String[] a) { int n = g(); System.out.println(twice(n) + n); } }"""
    whole = """class B { public static void main(String[] a) { int n = g();
      System.out.println(n * 2 + n); } }"""
    assert dna(split, "java") == dna(whole, "java")


def test_uncalled_and_recursive_functions_stay():
    assert "FUNC" in dna("def solve(n):\n    return n + 1\n")
    assert "FUNC" in dna("def f(n):\n    return f(n - 1) + f(n - 2)\nprint(f(5))\n")


def test_overloaded_names_are_left_alone():
    src = """class A { static int f(int x) { return x; } static int f(int x, int y) { return x + y; }
      public static void main(String[] a) { System.out.println(f(1, 2)); } }"""
    assert dna(src, "java").count("FUNC") == 2


def test_expansion_cannot_explode():
    src = "def f0(x):\n    return x + x\n" + "".join(
        f"def f{i}(x):\n    return f{i - 1}(x) + f{i - 1}(x)\n" for i in range(1, 40))
    start = time.perf_counter()
    normalise(src + "print(f39(1))\n", "python")
    assert time.perf_counter() - start < 5


def test_matching_regions_stay_inside_the_function_they_came_from():
    split = "def reverse(k):\n    while k != 0:\n        print(k % 10)\n        k = k // 10\n" + (
        "\n" * 40) + "n = int(input())\nreverse(n)\n"
    result = compare(prepare(normalise(split, "python")), prepare(normalise(WHOLE, "python")))
    assert result.score == pytest.approx(1.0)
    for r in result.regions:
        assert r.a_lines[1] <= 4 or r.a_lines[0] >= 45, r  # never a 50-line span


# ---- throwaway variables -------------------------------------------------------------

def test_variable_used_once_right_away_is_folded():
    assert folded("n = g()\nwhile n:\n    r = n % 10\n    print(r)\n    n = n // 10\n") == folded(
        "n = g()\nwhile n:\n    print(n % 10)\n    n = n // 10\n")


def test_variable_used_twice_is_kept():
    assert "ASSIGN" in folded("r = g()\nprint(r, r)\n")


def test_value_is_not_moved_into_a_loop():
    assert folded("r = g()\nwhile h():\n    print(r)\n").startswith("PROGRAM(ASSIGN")


# ---- functional style ------------------------------------------------------------------

LOOP = "r = []\nfor x in a:\n    if x > 1:\n        r.append(x * 2)\nprint(r, r)\n"


@pytest.mark.parametrize("src,lang", [
    ("r = [x * 2 for x in a if x > 1]\nprint(r, r)\n", "python"),
    ("const r = a.filter(x => x > 1).map(x => x * 2); console.log(r, r);", "javascript"),
    ("r = list(map(lambda x: x * 2, filter(lambda x: x > 1, a)))\nprint(r, r)\n", "python"),
])  # fmt: skip
def test_map_and_filter_equal_a_loop(src, lang):
    assert dna(src, lang) == dna(LOOP)


def test_java_streams_equal_a_loop():
    stream = """class A { static void f(List<Integer> a) { List<Integer> r = a.stream()
      .filter(x -> x > 1).map(x -> x * 2).collect(Collectors.toList()); g(r, r); } }"""
    loop = """class A { static void f(List<Integer> a) { List<Integer> r = new ArrayList<>();
      for (int x : a) { if (x > 1) { r.add(x * 2); } } g(r, r); } }"""
    assert dna(stream, "java") == dna(loop, "java")


def test_for_each_callbacks_equal_a_loop():
    loop = dna("for (const x of a) { g(x); }", "javascript")
    assert dna("a.forEach(x => { g(x); });", "javascript") == loop
    assert dna("a.forEach(function (x) { g(x); });", "javascript") == loop


# ---- macros and fall-through ---------------------------------------------------------------

def test_constant_macro_is_a_literal():
    assert dna("#define MAX 10\nint f(int n) { return n + MAX; }", "c") == dna(
        "int f(int n) { return n + 10; }", "c")


def test_function_macro_is_expanded():
    assert dna("#define SQ(x) ((x) * (x))\nint f(int n) { return SQ(n) + 1; }", "c") == dna(
        "int f(int n) { return n * n + 1; }", "c")


def test_loop_macro_does_not_break_parsing():
    src = "#define SQ(x) ((x)*(x)\nint f(int n) { return SQ(n); }"  # unbalanced on purpose
    assert "FUNC" in dna(src, "c")


def test_switch_fall_through_runs_the_next_case_too():
    fall = "void f(int n) { switch (n) { case 1: g(n); case 2: h(n, n); break; default: k(); } }"
    chain = "void f(int n) { if (n == 1) { g(n); h(n, n); } else if (n == 2) { h(n, n); } else { k(); } }"
    assert dna(fall, "c") == dna(chain, "c")


# ---- recursion (thorough mode) ---------------------------------------------------------------

def test_tail_recursion_becomes_a_loop_in_thorough_mode():
    rec = "def gcd(a, b):\n    if b == 0:\n        return a\n    return gcd(b, a % b)\n"
    out = dna(rec, thorough=True)
    assert "LOOP(EQ(VAR,LIT)" in out and "CALL" not in out
    assert "LOOP" not in dna(rec)


def test_linear_recursion_becomes_an_accumulating_loop():
    rec = "def fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)\n"
    out = dna(rec, thorough=True)
    assert "LOOP(CMP(VAR,LIT),BLOCK(ASSIGN(VAR,MUL(VAR,VAR)),ASSIGN(VAR,SUB(VAR,LIT))))" in out


def test_batch_can_run_in_thorough_mode():
    rec = "def s(n):\n    if n == 0:\n        return 0\n    return n + s(n - 1)\nprint(s(g()))\n"
    loop = "def s(n):\n    t = 0\n    while n != 0:\n        t = n + t\n        n = n - 1\n    return t\nprint(s(g()))\n"
    subs = [Submission("a.py", rec), Submission("b.py", loop)]
    plain, deep = (analyse_batch(subs, thorough=t).pairs[0].comparison.score for t in (False, True))
    assert deep > plain and deep > 0.9


# ---- safety --------------------------------------------------------------------------------------

@pytest.mark.parametrize("src,lang", [
    ("x = " + "[y for y in " * 60 + "a" + "]" * 60 + "\n", "python"),
    ("void f(int *a) { " + "a[" * 60 + "0" + "]++" * 60 + "; }", "c"),
])  # fmt: skip
def test_hostile_nesting_finishes_or_is_refused(src, lang):
    start = time.perf_counter()
    try:
        normalise(src, lang)
    except SourceError:
        pass
    assert time.perf_counter() - start < 10


def test_folding_does_not_depend_on_statement_order():
    one = "a = f(x)\nb = h(x)\nm = t / c\ns = a - b\nprint(m, m, s, s)\n"
    two = "m = t / c\na = f(x)\nb = h(x)\ns = a - b\nprint(m, m, s, s)\n"
    assert folded(one).count("ASSIGN") == folded(two).count("ASSIGN") == 2


def test_value_is_not_moved_past_a_change_to_its_inputs():
    assert folded("a = n + 1\nn = 5\nprint(a, n)\n").startswith("PROGRAM(ASSIGN(VAR,ADD")


def test_tuple_assignment_with_dependencies_matches_a_temporary():
    assert dna("while b:\n    a, b = b, a % b\nprint(a)\n") == dna(
        "while b:\n    t = a % b\n    a = b\n    b = t\nprint(a)\n")


def test_a_program_s_own_function_hides_the_library_name():
    own = "def input(x):\n    return g(x) * 2\ny = input(3)\nprint(y, y)\n"
    kinds = [t.kind for t in normalise(own, "python").tokens]
    assert "IN" not in kinds and "MUL" in kinds

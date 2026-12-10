"""Library idioms that mean the same as a hand-written loop or another language's call."""

import pytest
from test_ir import body, dna

from codedna import normalise


def expanded(statements, language="python"):
    """Like test_ir.body, with sum/max/min written out as loops (an opt-in setting)."""
    if language == "python":
        src = "def f(a, b, n):\n" + "\n".join("    " + x for x in statements.splitlines())
    elif language == "java":
        src = "class A { void f(int[] a, int b, int n) {" + statements + "} }"
    else:
        src = "void f(int a[], int b, int n) {" + statements + "}"
    return str(normalise(src, language, expand_reductions=True).root)


def py(code):
    return expanded(code)


# ---- sum / max / min become the loop a student would write -----------------------

def test_sum_equals_a_hand_written_loop():
    assert py("s = sum(a)\nreturn s") == py("s = 0\nfor x in a:\n    s += x\nreturn s")


def test_sum_of_a_filtered_generator_equals_a_loop_with_an_if():
    assert py("s = sum(x * x for x in a if x % 2 == 0)\nreturn s") == py(
        "s = 0\nfor x in a:\n    if x % 2 == 0:\n        s += x * x\nreturn s")


def test_max_and_min_equal_hand_written_loops():
    assert py("m = max(a)\nreturn m") == py(
        "m = a[0]\nfor x in a:\n    if x > m:\n        m = x\nreturn m")
    assert py("m = min(a)\nreturn m") == py(
        "m = a[0]\nfor x in a:\n    if x < m:\n        m = x\nreturn m")


def test_two_argument_max_is_still_an_ordinary_call():
    assert "LOOP" not in py("m = max(n, b)\nreturn m")


def test_java_streams_and_cpp_algorithms_match_python_builtins():
    for src, lang in [("int s = Arrays.stream(a).sum(); return s;", "java"),
                      ("int s = accumulate(a.begin(), a.end(), 0); return s;", "cpp")]:
        assert "LOOP(CMP(VAR,LEN(VAR))" in expanded(src, lang)
    for src, lang in [("int m = Arrays.stream(a).max().getAsInt(); return m;", "java"),
                      ("int m = *max_element(a.begin(), a.end()); return m;", "cpp")]:
        assert "IF(CMP(VAR,VAR),BLOCK(ASSIGN(VAR,VAR)))" in expanded(src, lang)


def test_reductions_are_not_expanded_by_default():
    """An honest student using sum() should not look like a hand-written loop."""
    assert "LOOP" not in body("s = sum(a)\nreturn s", "python")


def test_long_call_chains_stay_fast():
    import time

    chain = "x = a" + ".f()" * 100 + "\n"  # doubling work per link would never finish
    start = time.perf_counter()
    normalise(chain, "python")
    assert time.perf_counter() - start < 2


def test_sum_inside_print_still_works():
    out = py("print(sum(a))")
    assert "LOOP" in out and "OUT(VAR)" in out


# ---- maps ---------------------------------------------------------------------------

@pytest.mark.parametrize("src,lang", [
    ("m.put(n, m.get(n) + 1);", "java"),
    ("m[n] = m[n] + 1;", "cpp"),
    ("m.set(n, m.get(n) + 1);", "javascript"),
])  # fmt: skip
def test_map_updates_match_across_languages(src, lang):
    assert body(src, lang).replace("PARAM,PARAM,PARAM", "") == body("m[n] = m[n] + 1", "python").replace(
        "PARAM,PARAM,PARAM", "")


@pytest.mark.parametrize("src,lang", [
    ("if (m.containsKey(n)) g();", "java"), ("if (m.count(n)) g();", "cpp"),
    ("if (m.has(n)) g();", "javascript"), ("if (s.contains(n)) g();", "java"),
])  # fmt: skip
def test_membership_tests_match_python_in(src, lang):
    assert "IF(CONTAINS(VAR,VAR)" in body(src, lang)
    assert "IF(CONTAINS(VAR,VAR)" in body("if n in m:\n    g()", "python")


# ---- sorting ------------------------------------------------------------------------

@pytest.mark.parametrize("src,lang", [
    ("a.sort()", "python"), ("Arrays.sort(a);", "java"), ("Collections.sort(a);", "java"),
    ("sort(a.begin(), a.end());", "cpp"), ("std::sort(a, a + n);", "cpp"),
    ("a.sort();", "javascript"),
])  # fmt: skip
def test_sorting_is_recognised_in_every_language(src, lang):
    assert "SORT(VAR)" in body(src, lang)


def test_sorted_copy_is_a_sort_too():
    assert "ASSIGN(VAR,SORT(VAR))" in body("b = sorted(a)\nreturn b", "python")


def test_whole_program_still_parses_with_idioms():
    assert dna("def f(a):\n    return sum(a) + max(a)\n", "python").startswith("PROGRAM(FUNC")

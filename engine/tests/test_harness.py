"""Function assignments in Java, C and C++: types are read from the student's own code."""

import pytest

from codedna.behaviour import FunctionCase, run_function_tests
from codedna.runner import Limits, SubprocessRunner, toolchain_missing

RUNNER = SubprocessRunner(trusted=True, limits=Limits(seconds=4))


def passed(source, language, function, cases, **kw):
    if toolchain_missing(language):
        pytest.skip(f"{language} toolchain not installed")
    report = run_function_tests(source, language, function,
                                [FunctionCase(a, e) for a, e in cases], RUNNER, **kw)  # fmt: skip
    assert all(c.status == "ok" for c in report.cases), report.cases
    return report.passed


ADD = [([1, 2], 3), ([10, -4], 6)]


@pytest.mark.parametrize("language,source", [
    ("c", '#include <stdio.h>\nint add(int a, int b) { printf("debug\\n"); return a + b; }'),
    ("c", "int add(int a, int b) { return a + b; }\nint main(void) { return 7; }"),
    ("cpp", '#include <iostream>\nint add(int a, int b) { std::cout << "debug\\n"; return a + b; }'),
    ("cpp", "#define int long long\nint add(int a, int b) { return a + b; }"),
    ("cpp", "class Solution { public: int add(int a, int b) { return a + b; } };"),
    ("java", 'public class Main { static int add(int a, int b) { System.out.println("x"); return a + b; } }'),
    ("java", "class Solution { public int add(int a, int b) { return a + b; } }"),
    ("java", "public static int add(int a, int b) { return a + b; }"),
])  # fmt: skip
def test_integers_in_every_usual_layout(language, source):
    assert passed(source, language, "add", ADD) == 2


TEXT = [(["héllo wörld \"q\""], "héllo wörld \"q\"!"), ([""], "!")]


def test_text_survives_quotes_accents_and_empty_strings():
    assert passed("class A { static String f(String s) { return s + \"!\"; } }", "java", "f", TEXT) == 2
    cpp = "#include <string>\nusing namespace std;\nstring f(const string& s) { return s + \"!\"; }"
    assert passed(cpp, "cpp", "f", TEXT) == 2
    assert passed("#include <string.h>\nchar *f(char *s) { return strcat(s, \"!\"); }", "c", "f", TEXT) == 2


NESTED = [([[[1, 2], [3]]], [1, 2, 3]), ([[]], [])]


def test_nested_arrays_and_lists():
    cpp = """#include <vector>
using namespace std;
vector<int> flat(vector<vector<int>>& g) { vector<int> r; for (auto& a : g) for (int x : a) r.push_back(x); return r; }"""
    java = """import java.util.*;
class A { static List<Integer> flat(int[][] g) { List<Integer> r = new ArrayList<>();
  for (int[] a : g) for (int x : a) r.add(x); return r; } }"""
    assert passed(cpp, "cpp", "flat", NESTED) == 2
    assert passed(java, "java", "flat", NESTED) == 2


IN_PLACE = [([[3, 1, 2], 3], [1, 2, 3])]


def test_functions_that_change_an_array_in_place():
    c = ("void order(int a[], int n) { for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++)"
         " if (a[j] < a[i]) { int t = a[i]; a[i] = a[j]; a[j] = t; } }")  # fmt: skip
    assert passed(c, "c", "order", IN_PLACE) == 1
    assert passed(c, "cpp", "order", IN_PLACE) == 1
    java = "class A { void order(int[] a, int n) { java.util.Arrays.sort(a); } }"
    assert passed(java, "java", "order", IN_PLACE) == 1


def test_decimals_booleans_and_characters():
    assert passed("double half(double x) { return x / 2; }", "c", "half", [([5], 2.5)], tolerance=1e-9) == 1
    assert passed("bool odd(long long x) { return x % 2; }", "cpp", "odd", [([3], True), ([4], False)]) == 2
    java = "class A { static char first(String s) { return s.charAt(0); } }"
    assert passed(java, "java", "first", [(["abc"], "a")]) == 1


def test_wrong_answers_fail():
    if toolchain_missing("c"):
        pytest.skip("gcc not installed")
    report = run_function_tests("int add(int a, int b) { return a - b; }", "c", "add",
                                [FunctionCase([1, 2], 3)], RUNNER)  # fmt: skip
    assert report.passed == 0 and report.cases[0].status == "ok"


@pytest.mark.parametrize("source", ["int other(int a) { return a; }", "struct S f(struct S s) { return s; }",
                                    "int *f(int a) { return 0; }"])  # fmt: skip
def test_missing_or_unsupported_functions_are_reported_per_case(source):
    report = run_function_tests(source, "c", "f", [FunctionCase([1], 1)] * 2, RUNNER)
    assert [c.status for c in report.cases] == ["unsupported_function"] * 2 and report.passed == 0


def test_arguments_that_do_not_fit_are_a_clear_error():
    with pytest.raises(ValueError, match="does not fit"):
        run_function_tests("int f(int a) { return a; }", "c", "f", [FunctionCase(["text"], 1)], RUNNER)

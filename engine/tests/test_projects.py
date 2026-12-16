"""Multi-file submissions, and starter code that was renamed or given in another language."""

import pytest

from codedna import Submission, analyse_batch, compare, normalise, normalise_many, prepare
from codedna.pipeline import locate

SHAPES = """public class Shapes {
  static double area(double w, double h) { double a = w * h; if (a < 0) { a = -a; } return a; }
}
"""
MAIN = """public class Main {
  public static void main(String[] args) {
    double total = 0;
    for (int i = 0; i < 10; i++) { total += Shapes.area(i, i + 1); }
    System.out.println(total);
  }
}
"""


def test_a_project_matches_the_same_code_in_one_file():
    project = prepare(normalise_many({"Shapes.java": SHAPES, "Main.java": MAIN}))
    single = prepare(normalise(SHAPES + MAIN, "java"))
    assert compare(project, single).score >= 0.95


def test_lines_map_back_to_the_right_file():
    program = normalise_many({"Main.java": MAIN, "Shapes.java": SHAPES})
    assert [name for name, *_ in program.files] == ["Main.java", "Shapes.java"]
    loop = next(t for t in program.tokens if t.kind == "LOOP")
    assert locate(program, loop.start_line) == ("Main.java", 4)
    area = next(t for t in program.tokens if t.unit == "area")  # expanded into main
    assert locate(program, area.start_line) == ("Shapes.java", 2)


def test_project_language_comes_from_its_files():
    program = normalise_many({"a.h": "int f(int x);", "a.cpp": "int f(int x) { return x; }"})
    assert program.language == "cpp"


def test_batch_accepts_projects_as_submissions():
    subs = [Submission("ana", {"Shapes.java": SHAPES, "Main.java": MAIN}),
            Submission("ben", {"All.java": SHAPES + MAIN}),
            Submission("cy.py", "print(1)\n")]  # fmt: skip
    top = analyse_batch(subs).pairs[0]
    assert {top.a, top.b} == {"ana", "ben"} and top.comparison.score >= 0.95


def test_an_empty_project_is_rejected():
    with pytest.raises(ValueError):
        normalise_many({})


# ---- starter code -----------------------------------------------------------------

STARTER = """def read_numbers(path):
    numbers = []
    with open(path) as handle:
        for line in handle:
            if line.strip():
                numbers.append(int(line) * 1)
    return numbers
"""
OWN = "def solve(xs):\n    best = xs[0]\n    for x in xs:\n        best = best * 2 + x\n    return best\n"


def test_renamed_starter_code_is_still_removed():
    renamed = STARTER.replace("read_numbers", "load").replace("numbers", "vals")
    kept = normalise(renamed + OWN, "python", templates=[STARTER])
    assert str(kept.root) == str(normalise(OWN, "python").root)


def test_starter_code_given_in_another_language_is_removed():
    java_starter = """class Starter { static int[] readNumbers(String path) {
      java.util.ArrayList<Integer> numbers = new java.util.ArrayList<>();
      for (String line : lines(path)) { if (line.strip()) { numbers.add(Integer.parseInt(line) * 1); } }
      return numbers; } }"""
    python = """def read_numbers(path):
    numbers = []
    for line in lines(path):
        if line.strip():
            numbers.append(int(line) * 1)
    return numbers
""" + OWN
    kept = normalise(python, "python", templates=[(java_starter, "java")])
    assert str(kept.root) == str(normalise(OWN, "python").root)


def test_small_common_statements_are_not_removed_by_shape():
    starter = "x = 0\nprint(x)\n"
    student = "y = 0\nz = g(y)\nprint(z)\n"
    assert str(normalise(student, "python", templates=[starter]).root) == str(
        normalise(student, "python").root)


def test_batch_applies_starter_code_from_another_language():
    java_starter = """class S { static int helper(int[] a) { int t = 0;
      for (int i = 0; i < a.length; i++) { if (a[i] > 0) { t = t + a[i] * 2; } } return t; } }"""
    helper = ("def helper(a):\n    t = 0\n    for i in range(len(a)):\n        if a[i] > 0:\n"
              "            t = t + a[i] * 2\n    return t\n")
    subs = [Submission("x.py", helper + "print(helper([1, 2]))\n"),
            Submission("y.py", helper + "print(max(helper([3]), 5) - 2)\n")]  # fmt: skip
    with_starter = analyse_batch(subs, templates={"java": [java_starter]})
    without = analyse_batch(subs)
    assert with_starter.pairs[0].comparison.score < without.pairs[0].comparison.score

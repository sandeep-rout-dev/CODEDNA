"""Normalisation: what must look the same, and what must stay different."""

import pytest

from codedna import SourceError, detect_language, normalise

LANGS = ["c", "cpp", "java", "python", "javascript"]


def dna(source, language, **kw):
    return str(normalise(source, language, **kw).root)


def body(statements, language):
    """DNA of statements placed in a function; `;`-separated C-like or Python code."""
    if language == "python":
        src = "def f(a, b, n):\n" + "\n".join("    " + x for x in statements.splitlines())
    elif language == "javascript":
        src = "function f(a, b, n) {" + statements + "}"
    elif language == "java":
        src = "class A { void f(int[] a, int b, int n) {" + statements + "} }"
    else:
        src = "void f(int a[], int b, int n) {" + statements + "}"
    return dna(src, language)


@pytest.mark.parametrize("name,expected", [
    ("a.c", "c"), ("a.h", "cpp"), ("a.CPP", "cpp"), ("a.hpp", "cpp"), ("A.java", "java"),
    ("x/y.py", "python"), ("a.js", "javascript"), ("a.txt", None), ("noext", None),
])
def test_detects_language_from_extension(name, expected):
    assert detect_language(name) == expected


def test_unknown_language_is_rejected():
    with pytest.raises(SourceError, match="language"):
        normalise("x", "cobol")


def test_oversized_source_is_rejected():
    with pytest.raises(SourceError, match="large"):
        normalise("x" * 1_000_001, "python")


def test_deeply_nested_source_is_rejected_cleanly():
    with pytest.raises(SourceError, match="nested"):
        normalise("x=" + "(" * 3000 + "1" + ")" * 3000, "python")


@pytest.mark.parametrize("language", LANGS)
def test_empty_source_gives_empty_dna(language):
    assert normalise("", language).tokens == []


def test_syntax_error_is_flagged_not_fatal():
    program = normalise("int f( { x = 1;", "c")
    assert program.has_errors


@pytest.mark.parametrize("inc", ["i++", "++i", "i += 1", "i = i + 1"])
def test_increments_are_equivalent(inc):
    assert body(f"int i=b; {inc}; return i;", "c") == body("int i=b; i = i + 1; return i;", "c")


@pytest.mark.parametrize("language,decl", [("c", "int "), ("cpp", "int "), ("java", "int "),
                                           ("javascript", "let ")])
def test_for_equals_while(language, decl):
    loop = body(f"for ({decl}i = 0; i < n; i++) {{ b += i; }} return b;", language)
    assert loop == body(f"{decl}i = 0; while (i < n) {{ b += i; i++; }} return b;", language)
    assert "LOOP(CMP(VAR,VAR),BLOCK(" in loop


def test_python_range_equals_c_for():
    py = body("for i in range(n):\n    b += i\nreturn b", "python")
    assert py == body("for (int i = 0; i < n; i++) { b += i; } return b;", "c")


@pytest.mark.parametrize("args", ["n", "0, n", "0, n, 1"])
def test_range_forms_are_equivalent(args):
    assert body(f"for i in range({args}):\n    g(i)", "python") == body(
        "for i in range(n):\n    g(i)", "python")


def test_descending_range_equals_decrement():
    assert body("for i in range(n, 0, -1):\n    g(i)", "python") == body(
        "for (int i = n; i > 0; i--) g(i);", "c")


def test_foreach_is_the_same_in_every_language():
    expected = body("for x in a:\n    g(x)", "python")
    assert body("for (auto x : a) { g(x); }", "cpp") == expected
    assert body("for (int x : a) { g(x); }", "java") == expected
    assert body("for (const x of a) { g(x); }", "javascript") == expected
    assert body("for (let i = 0; i < a.length; i++) { const x = a[i]; g(x); }",
                "javascript") == expected


def test_swap_idioms_are_equivalent():
    expected = body("t = a\na = b\nb = t", "python")
    assert body("a, b = b, a", "python") == expected
    assert body("[a, b] = [b, a];", "javascript") == expected


def test_braces_do_not_matter():
    assert body("if (b) return 1; else return n;", "c") == body(
        "if (b) { return 1; } else { return n; }", "c")


def test_elif_equals_else_if():
    assert body("if b:\n    g()\nelif n:\n    h()\nelse:\n    g()", "python") == body(
        "if (b) g(); else if (n) h(); else g();", "javascript")


def test_switch_equals_if_chain():
    assert body("switch (n) { case 1: g(); break; case 2: h(); break; default: k(); }", "c") == (
        body("if (n == 1) g(); else if (n == 2) h(); else k();", "c"))


def test_java_and_js_switch_match_c_switch():
    text = "switch (n) { case 1: g(); break; default: k(); }"
    assert body(text, "c") in (body(text, "javascript"),)
    assert body(text, "c") == body(text, "java")


def test_output_calls_are_equivalent():
    expected = body("print(n)", "python")
    assert 'OUT(VAR)' in expected
    assert body('printf("%d\\n", n);', "c") == expected
    assert body('std::cout << "n=" << n << std::endl;', "cpp") == expected
    assert body('System.out.println("n=" + n);', "java") == expected
    assert body("console.log(`n=${n}`);", "javascript") == expected
    assert body('print(f"n={n}")', "python") == expected


def test_constructs_with_different_meaning_stay_different():
    variants = ["b = n + 1; g(b);", "b = n * 1; g(b);", "b = n < 1; g(b);", "b = n == 1; g(b);",
                "b = g(n); g(b);", "if (n) b = n; g(b);", "while (n) b = n; g(b);"]
    assert len({body(v, "c") for v in variants}) == len(variants)


def test_java_class_wrapper_and_main_disappear():
    java = dna("public class M { public static void main(String[] args) "
               "{ System.out.println(g(1)); } }", "java")
    assert java == dna("print(g(1))", "python") == "PROGRAM(OUT(CALL(LIT)))"


def test_definition_order_of_main_does_not_matter():
    f, m = "static int f(int x) { return x; }", (
        "public static void main(String[] a) { System.out.println(f(1)); }")
    assert dna(f"class A {{ {f} {m} }}", "java") == dna(f"class A {{ {m} {f} }}", "java")


def test_c_prototypes_are_ignored():
    f = "int f(int x) { return x; }"
    assert dna("int f(int x); " + f, "c") == dna(f, "c")


def test_vector_constructor_in_body_is_a_collection():
    assert "ASSIGN(VAR,COLL(VAR))" in dna(
        "int f(int n) { vector<int> a(n); return a[0]; }", "cpp")


def test_list_comprehension_contains_its_loop():
    out = body("r = [x * 2 for x in a if x]\nreturn r", "python")
    for part in ("LOOP(", "IF(VAR", "APPEND("):
        assert part in out


# ---- tokens and source lines --------------------------------------------------

def test_tokens_map_back_to_source_lines():
    program = normalise("def f(a):\n\n    # note\n    while a:\n        a = a - 1\n    return a\n",
                        "python")
    lines = {t.kind: t.start_line for t in program.tokens if t.kind in ("FUNC", "LOOP", "RETURN")}
    assert lines == {"FUNC": 1, "LOOP": 4, "RETURN": 6}


def test_multi_line_statement_records_its_end():
    tok = normalise("x = g(1,\n      2)\nprint(x, x)", "python").tokens[0]
    assert (tok.kind, tok.start_line, tok.end_line) == ("ASSIGN", 1, 2)


# ---- dead code -----------------------------------------------------------------

def same_after_stripping(dirty, clean, language="c"):
    assert body(dirty, language) == body(clean, language)


@pytest.mark.parametrize("dead", ["return b; g();", "if (0) { g(); } return b;",
                                  "while (0) { g(); } return b;",
                                  "int junk = 7; return b;",
                                  "int p = 1; int q = p + 2; return b;",
                                  "if (1) { return b; }"])
def test_dead_code_is_removed(dead):
    same_after_stripping(dead, "return b;")


@pytest.mark.parametrize("live,language", [
    ("int x = g(); return b;", "c"),           # call may have side effects
    ("a[0] = 1; return b;", "c"),              # writes through an array
    ("do { g(); } while (0); return b;", "c"), # runs once
    ("int x = b / n; return b;", "c"),         # may crash
])
def test_code_with_effects_is_kept(live, language):
    assert body(live, language) != body("return b;", language)


def test_writes_to_reference_parameters_are_kept():
    assert "ASSIGN" in dna("void f(int& out) { out = 5; }", "cpp")


def test_writes_through_local_references_are_kept():
    assert dna("void f(int& a) { int& r = a; r = 5; }", "cpp").count("ASSIGN") == 2


def test_code_after_label_is_kept():
    assert "CALL" in body("goto end; return b; end: g();", "c")


def test_loop_update_survives_trailing_continue():
    assert "ADD" in body("for (int i = 0; i < n; i++) { g(i); continue; }", "c")


def test_hoisted_js_function_survives_return():
    assert dna("function f() { return g(); function g() { return h(); } }",
               "javascript").count("FUNC") == 2


# ---- starter code ---------------------------------------------------------------

TEMPLATE = """import sys

def read_numbers(path):
    with open(path) as handle:
        return [int(line) for line in handle.read().split()]

def solve(numbers):
    # TODO: your code here
    pass
"""


def test_untouched_template_leaves_nothing_to_compare():
    assert normalise(TEMPLATE, "python", templates=[TEMPLATE]).tokens == []


def test_student_code_inside_template_survives_alone():
    src = TEMPLATE.replace("    pass\n", "    total = helper(numbers)\n    return total * 3\n")
    out = dna(src, "python", templates=[TEMPLATE])
    assert out == "PROGRAM(ASSIGN(VAR,CALL(VAR)),RETURN(MUL(VAR,LIT)))"


def test_unrelated_template_removes_nothing():
    src = "def f(a):\n    return a + 1\n"
    assert dna(src, "python", templates=[TEMPLATE]) == dna(src, "python")


def test_empty_template_removes_nothing():
    src = "x = g(1)\nprint(x)"
    assert dna(src, "python", templates=["", "# only a comment"]) == dna(src, "python")


# ---- writes that only look unused -------------------------------------------------

def test_writes_through_pointers_are_kept():
    assert "ASSIGN(INDEX(VAR),LIT)" in dna("void f(int* a) { int* p = a; *p = 5; }", "c")


def test_writes_through_foreach_references_are_kept():
    out = dna("void f(vector<int>& a) { for (auto& x : a) x = 0; }", "cpp")
    assert "ASSIGN(VAR,LIT),ASSIGN(VAR,ADD" in out


def test_object_fields_are_kept():
    assert "ASSIGN" in dna("class A:\n    def f(self):\n        self.x = 1\n", "python")


@pytest.mark.parametrize("language,src", [
    ("java", "class Secret extends Base { }"), ("python", "class Secret(Base):\n    pass"),
    ("javascript", "class Secret extends Base { }"), ("cpp", "class Secret : public Base { };"),
])
def test_class_names_never_reach_the_dna(language, src):
    assert dna(src, language) == "PROGRAM()"

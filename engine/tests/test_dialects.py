"""The newer languages give the DNA that their relatives give."""

import random
import re
from itertools import combinations

import pytest
from newer_samples import NEWER, WIDE
from samples import SAMPLES

from codedna import SourceError, compare, normalise, prepare
from codedna.dialects import DIALECTS
from codedna.parsing import detect_language, parse

WRAP = {
    "typescript": "function f(a: number[], b: number, n: number) {\n%s\n}",
    "tsx": "function f(a: number[], b: number, n: number) {\n%s\n}",
    "csharp": "class A { void F(int[] a, int b, int n) {\n%s\n} }",
    "go": "package main\nfunc f(a []int, b int, n int) {\n%s\n}",
    "php": "<?php function f($a, $b, $n) {\n%s\n}",
    "kotlin": "fun f(a: IntArray, b: Int, n: Int) {\n%s\n}",
    "python": "def f(a, b, n):\n%s",
}


def dna(source, language):
    program = normalise(source, language)
    assert not program.has_errors, source
    return str(program.root)


def body(code, language):
    if language == "python":
        code = "\n".join("    " + line for line in code.splitlines())
    return dna(WRAP[language] % code, language)


@pytest.mark.parametrize("task", ["gcd", "bubble", "search"])
@pytest.mark.parametrize("language", DIALECTS)
def test_the_samples_score_like_the_older_languages(task, language):
    """No lower than the older languages score among themselves. Kotlin's gcd does: a Kotlin
    function can't change its parameters, so the program itself has two more lines."""
    new = prepare(normalise(NEWER[task][language], language))
    olds = {old: prepare(normalise(source, old)) for old, source in SAMPLES[task].items()}
    usual = min(compare(x, y).score for x, y in combinations(olds.values(), 2))
    least = 0.7 if (task, language) == ("gcd", "kotlin") else usual - 1e-9
    for old, program in olds.items():
        assert compare(new, program).score >= least, old
    for other in set(NEWER) - {task}:
        for old, source in SAMPLES[other].items():
            assert compare(new, prepare(normalise(source, old))).score <= 0.45, (other, old)


@pytest.mark.parametrize("language", ["typescript", "tsx"])
@pytest.mark.parametrize("task", ["gcd", "bubble", "search"])
def test_types_add_nothing_to_javascript(task, language):
    assert dna(SAMPLES[task]["javascript"], language) == dna(SAMPLES[task]["javascript"], "javascript")
    assert dna(NEWER[task][language], language) == dna(SAMPLES[task]["javascript"], "javascript")


# Each line is Python first, then what people write for the same thing.
SAME = {
    "for each": ("for x in a:\n    print(x)", {
        "typescript": "for (const x of a) { console.log(x); }",
        "csharp": "foreach (int x in a) { Console.WriteLine(x); }",
        "go": "for _, x := range a { fmt.Println(x) }",
        "php": "foreach ($a as $x) { echo $x; }",
        "kotlin": "for (x in a) { println(x) }"}),
    "for each with position": ("for i, x in enumerate(a):\n    print(i, x)", {
        "go": "for i, x := range a { fmt.Println(i, x) }",
        "php": "foreach ($a as $i => $x) { echo $i, $x; }",
        "kotlin": 'for ((i, x) in a.withIndex()) { println("$i $x") }'}),
    "counting": ("for i in range(n):\n    print(i)", {
        "csharp": 'for (int i = 0; i < n; i++) { Console.Write("{0} ", i); }',
        "go": 'for i := 0; i < n; i++ { fmt.Printf("%d", i) }',
        "php": 'for ($i = 0; $i < $n; $i++) { printf("%d", $i); }',
        "kotlin": "for (i in 0 until n) { print(i) }"}),
    "positions": ("for i in range(len(a)):\n    print(a[i])", {
        "go": "for i := range a { fmt.Println(a[i]) }",
        "kotlin": "for (i in a.indices) { println(a[i]) }"}),
    "counting down": ("for i in range(n, 0, -1):\n    print(i)", {
        "csharp": "for (int i = n; i > 0; i--) { Console.WriteLine(i); }",
        "go": "for i := n; i > 0; i-- { fmt.Println(i) }",
        "kotlin": "for (i in n downTo 1) { println(i) }"}),
    "append": ("r = []\nfor x in a:\n    if x > b:\n        r.append(x)\nreturn r", {
        "typescript": "const r: number[] = []; for (const x of a) { if (x > b) { r.push(x); } } return r;",
        "csharp": "var r = new List<int>(); foreach (var x in a) { if (x > b) r.Add(x); } return r;",
        "go": "r := []int{}\nfor _, x := range a { if x > b { r = append(r, x) } }\nreturn r",
        "php": "$r = []; foreach ($a as $x) { if ($x > $b) { $r[] = $x; } } return $r;",
        "kotlin": "val r = mutableListOf<Int>()\nfor (x in a) { if (x > b) r.add(x) }\nreturn r"}),
    "filter and map": ("r = [x * 2 for x in a if x > b]\nreturn r", {
        "typescript": "const r = a.filter((x: number) => x > b).map(x => x * 2); return r;",
        "csharp": "var r = a.Where(x => x > b).Select(x => x * 2).ToList(); return r;",
        "kotlin": "val r = a.filter { it > b }.map { x -> x * 2 }\nreturn r"}),
    "sorting": ("a.sort()\nreturn a", {
        "typescript": "a.sort(); return a;", "csharp": "Array.Sort(a); return a;",
        "go": "sort.Ints(a)\nreturn a", "php": "sort($a); return $a;", "kotlin": "a.sort()\nreturn a"}),
    "membership": ("if n in a:\n    print(b)", {
        "typescript": "if (a.includes(n)) { console.log(b); }",
        "csharp": "if (a.Contains(n)) Console.WriteLine(b);",
        "php": "if (in_array($n, $a)) { echo $b; }", "kotlin": "if (n in a) println(b)"}),
    "map update": ("a[n] = a[n] + 1", {
        "typescript": "a[n]!++;", "csharp": "a[n] += 1;", "go": "a[n]++", "php": "$a[$n]++;", "kotlin": "a[n]++"}),
    "choice": ("return n if n > b else b", {
        "typescript": "return n > b ? n : b;", "csharp": "return n > b ? n : b;",
        "php": "return $n > $b ? $n : $b;", "kotlin": "return if (n > b) n else b"}),
    "swap": ("a[0], a[n] = a[n], a[0]", {
        "typescript": "[a[0], a[n]] = [a[n], a[0]];", "csharp": "(a[0], a[n]) = (a[n], a[0]);",
        "go": "a[0], a[n] = a[n], a[0]", "php": "[$a[0], $a[$n]] = [$a[$n], $a[0]];"}),
    "failure": ("raise ValueError('x')", {
        "typescript": "throw new Error('x');", "csharp": 'throw new Exception("x");',
        "php": "throw new Exception('x');", "kotlin": 'throw Exception("x")'}),
    "messages are not values": ("print('n is', n)", {
        "typescript": "console.log(`n is ${n}`);", "csharp": 'Console.WriteLine($"n is {n}");',
        "php": 'echo "n is $n\\n";', "kotlin": 'println("n is $n")', "go": 'fmt.Println("n is", n)'}),
}  # fmt: skip


@pytest.mark.parametrize(("idea", "language"), [(i, lang) for i, (_, by) in SAME.items() for lang in by])
def test_the_same_idea_gives_the_same_dna_as_python(idea, language):
    python, others = SAME[idea]
    assert body(others[language], language) == body(python, "python")


@pytest.mark.parametrize(("language", "code"), [
    ("csharp", "switch (n) { case 1: case 2: b = 1; break; case 3: b = 2; break; default: b = 3; break; } return b;"),
    ("go", "switch n { case 1, 2: b = 1; case 3: b = 2; default: b = 3 }\nreturn b"),
    ("php", "switch ($n) { case 1: case 2: $b = 1; break; case 3: $b = 2; break; default: $b = 3; } return $b;"),
    ("kotlin", "var c = b\nwhen (n) { 1, 2 -> c = 1; 3 -> c = 2; else -> c = 3 }\nreturn c"),
])  # fmt: skip
def test_a_switch_is_an_if_chain(language, code):
    assert "IF(LOGIC(EQ(VAR,LIT),EQ(VAR,LIT)),BLOCK(ASSIGN(VAR,LIT)),BLOCK(IF(EQ(VAR,LIT)," in body(code, language)


@pytest.mark.parametrize("language", DIALECTS)
def test_nearly_every_construct_is_read(language):
    assert not normalise(WIDE[language], language).has_errors


def test_a_try_keeps_its_order():
    for language, code in [("kotlin", "try { g(n) } catch (e: Exception) { g(b) }"),
                           ("csharp", "try { G(n); } catch (Exception e) { G(b); }"),
                           ("php", "try { g($n); } catch (Exception $e) { g($b); }")]:  # fmt: skip
        assert "TRY(BLOCK(CALL(VAR))),CATCH(BLOCK(CALL(VAR)))" in body(code, language), language


@pytest.mark.parametrize(("path", "language"), [
    ("a.ts", "typescript"), ("a.mts", "typescript"), ("a.cts", "typescript"), ("a.tsx", "tsx"), ("P.cs", "csharp"),
    ("a.go", "go"), ("a.php", "php"), ("A.KT", "kotlin"), ("a.kts", "kotlin"),
])  # fmt: skip
def test_file_endings(path, language):
    assert detect_language(path) == language


def test_ts_casts_and_tsx_tags_each_read_without_errors():
    assert not normalise("const x = <string>y;", "typescript").has_errors
    assert not normalise("const x = <p>{y}</p>;", "tsx").has_errors


def test_html_around_php_adds_nothing():
    code = "$x = 1; echo $x + 2;"
    assert dna(f"<h1>Hi</h1><?php {code} ?><p>bye</p>", "php") == dna(f"<?php {code}", "php")
    assert dna("<h1>Only a page</h1>", "php") == "PROGRAM()"


def test_a_file_without_an_opening_php_tag_is_read_as_code():
    assert dna("$x = readline(); echo $x + 2;", "php") == dna("<?php $x = readline(); echo $x + 2;", "php")


def test_comments_and_messages_are_still_evidence():
    for language, code in [("csharp", '// zebra\nvar x = "quokka";'), ("go", '// zebra\nx := "quokka"'),
                           ("php", '// zebra\n$x = "quokka";'), ("kotlin", '// zebra\nval x = "quokka"'),
                           ("typescript", '// zebra\nconst x = "quokka";')]:  # fmt: skip
        program = normalise(WRAP[language] % code, language)
        assert program.comments["zebra"] and program.messages["quokka"], language


def test_lines_point_into_the_original():
    program = normalise(NEWER["gcd"]["go"], "go")
    [loop] = [n for n in program.root.walk() if n.kind == "LOOP"]
    assert (loop.start_line, loop.end_line) == (6, 10)


def test_starter_code_is_removed():
    given = NEWER["search"]["csharp"]
    own = "class Mine { int Twice(int n) { int r = 0; while (n > 0) { r = r + 2; n = n - 1; } return r; } }"
    kinds = [t.kind for t in normalise(given + own, "csharp", [given]).tokens]
    assert kinds == [t.kind for t in normalise(own, "csharp").tokens]


@pytest.mark.parametrize("language", DIALECTS)
def test_broken_code_never_crashes(language):
    rng = random.Random(7)
    whole = "\n".join(NEWER[task][language] for task in NEWER) + "".join(
        "\n" + WRAP[language].replace("<?php ", "") % by[language] for _, by in SAME.values() if language in by)
    pieces = re.findall(r"\w+|\s+|[^\w\s]", whole)
    for _ in range(150):
        start = rng.randrange(len(pieces))
        cut = pieces[start : start + rng.randrange(5, 200)]
        for _ in range(rng.randrange(6)):
            del cut[rng.randrange(len(cut))]
            cut.insert(rng.randrange(len(cut) + 1), rng.choice(pieces))
        normalise(("<?php " if language == "php" else "") + "".join(cut), language)


@pytest.mark.parametrize("language", DIALECTS)
def test_deep_code_is_refused_and_not_a_crash(language):
    with pytest.raises(SourceError, match="deeply nested"):
        parse(("<?php " if language == "php" else "") + "x = " + "(" * 600 + "1" + ")" * 600, language)


@pytest.mark.parametrize("language", DIALECTS)
def test_wide_code_stays_fast(language):
    import time

    numbers = ", ".join("1" for _ in range(30_000))
    code = {"csharp": f"int[] x = {{ {numbers} }};", "go": f"x := []int{{ {numbers} }}",
            "php": f"$x = [{numbers}];", "kotlin": f"val x = listOf({numbers})"}  # fmt: skip
    start = time.perf_counter()
    normalise(WRAP[language] % code.get(language, f"const x = [{numbers}];"), language)
    assert time.perf_counter() - start < 6

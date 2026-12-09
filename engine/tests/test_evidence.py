"""Facts normalisation records for later explanation: no-effect code, names, loop forms."""

from fixtures import DISGUISED, ORIGINAL

from codedna import normalise


def test_no_effect_code_is_recorded_with_its_lines():
    removed = normalise(DISGUISED, "python").removed
    assert [(r.start_line, r.end_line) for r in removed] == [(3, 3), (13, 14)]


def test_clean_code_records_nothing_removed():
    assert normalise(ORIGINAL, "python").removed == []


def test_starter_code_is_not_reported_as_no_effect_code():
    template = "x = 1\nunused = 2\nprint(x)\n"
    assert normalise(template + "y = g(x)\nprint(y)\n", "python", templates=[template]).removed == []


def test_names_are_recorded_without_generated_ones():
    names = normalise(ORIGINAL, "python").names
    assert {"stats", "values", "total", "count", "v", "mean"} <= names
    assert not any(n.startswith("$") for n in names)


def test_loop_forms_are_counted_from_the_source():
    assert normalise(ORIGINAL, "python").loops == {"for-each": 1}
    assert normalise(DISGUISED, "python").loops == {"while": 1}
    src = "void f(int n){ for(int i=0;i<n;i++){} while(n){} do{}while(n); for(auto x: v){} }"
    assert normalise(src, "cpp").loops == {"for": 1, "while": 1, "do-while": 1, "for-each": 1}

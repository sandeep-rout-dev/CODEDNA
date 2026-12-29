"""Essays: shared passages, quotations, what is left out, and tricks."""

import json
import random

import pytest

from codedna import web
from codedna.explain import BANNED
from codedna.parsing import SourceError
from codedna.prose import LEAST, compare_texts, prepare_text

RIVER = ("The river rises in the hills of the interior and runs for almost nine hundred kilometres before it "
         "meets the sea. Every summer the monsoon fills it, and the great dam near the old town holds back "
         "enough water for the farms on both banks.")  # fmt: skip
MINE = ("My grandfather kept bees behind the school. He taught us to move slowly, to breathe out, and never to "
        "stand in the path between the hive and the flowers, because the bees remember it.")  # fmt: skip
OTHER = ("Parliament met on a cold Tuesday to argue about railways. Nobody agreed on the price of steel, and the "
         "minister left early with a headache and three new enemies.")  # fmt: skip


def text(words, **given):
    return prepare_text({"a.txt": words}, **given)


def pair(a, b, given=()):
    return compare_texts(prepare_text({"a": a}, given), prepare_text({"b": b}, given))


def shown(prose, passage, side):
    return " ".join(prose.words[p[side] + k].text for p in passage.pieces for k in range(p[2]))


def test_the_same_text_scores_one_and_another_scores_nothing():
    assert pair(RIVER, RIVER).score == 1
    assert pair(RIVER, MINE).score == 0 and pair(RIVER, MINE).passages == []


def test_capitals_punctuation_and_spacing_do_not_matter():
    assert pair(RIVER, RIVER.upper().replace(". ", " —\n\n ").replace(",", " ;")).score == 1


def test_a_passage_put_into_another_text_is_found_exactly():
    a, b = text(MINE + " " + RIVER + " " + MINE), text(OTHER + "\n" + RIVER)
    c = compare_texts(a, b)
    assert shown(a, c.passages[0], 0) == shown(b, c.passages[0], 1) == " ".join(w.text for w in text(RIVER).words)
    assert c.score == c.shares[1] > c.shares[0]  # the score is about the shorter text


def test_small_changes_inside_a_passage_do_not_break_it():
    changed = RIVER.replace("almost nine hundred", "about 900").replace("great dam", "huge dam").replace("holds back", "keeps")
    c = pair(RIVER, changed)
    assert len(c.passages) == 1 and 0.7 < c.score < 1


def test_a_few_words_in_common_are_no_passage():
    phrase = " ".join(RIVER.split()[: LEAST - 1])
    assert pair(MINE + " " + phrase, OTHER + " " + phrase).passages == []


def test_the_order_of_the_two_never_matters():
    rng = random.Random(3)
    sentences = [s for t in (RIVER, MINE, OTHER) for s in t.split(". ")]
    for _ in range(60):
        a, b = (". ".join(rng.choices(sentences, k=rng.randrange(1, 7))) for _ in range(2))
        one, two = pair(a, b), pair(b, a)
        assert one.score == two.score and one.shares == two.shares[::-1]
        assert [(p.a, p.b, p.size) for p in one.passages] == [(p.b, p.a, p.size) for p in two.passages]
        assert 0 <= one.score <= 1


@pytest.mark.parametrize("quote", ["“{}”", '"{}"', "«{}»", "„{}“"])
def test_a_quotation_is_shown_but_adds_nothing(quote):
    c = pair(MINE + " He said: " + quote.format(RIVER), OTHER + " " + RIVER)
    assert c.score == 0 and [p.quoted for p in c.passages] == [True]


def test_a_quoted_paragraph_from_word_counts_as_a_quotation():
    assert pair(f"{MINE}\n> {RIVER}\n{MINE}", RIVER).score == 0


def test_only_the_quoted_part_is_a_quotation():
    c = pair(f"{RIVER} “{MINE}”", f"{RIVER} {MINE}")
    assert sorted((p.quoted, p.size) for p in c.passages) == [(False, len(text(RIVER).ids)), (True, len(text(MINE).ids))]


def test_a_mark_that_is_never_closed_hides_nothing():
    assert pair("“" + RIVER, RIVER).score == 1
    assert pair('He is 6" tall. ' + RIVER, RIVER).score > 0.9


def test_what_everyone_was_given_is_left_out():
    question = "Explain in your own words why the great river of our state matters to the farmers who live on its banks."
    a, b = question + " " + RIVER, question + " " + MINE
    assert pair(a, b).score > 0 and pair(a, b, [question]).passages == []
    assert pair(a, a, [question]).score == 1  # the rest is still compared


def test_the_list_of_references_is_left_out():
    listed = "\nReferences\nPatel, R. (2019). Rivers of the eastern coast and their dams. New Delhi: Example Press, pp. 12 to 40."
    assert pair(RIVER + listed, MINE + listed).passages == []
    assert pair("References\n" + RIVER, RIVER).score == 1  # a heading at the start is no such list


@pytest.mark.parametrize("line", [
    "नदी पहाड़ों से निकलती है और समुद्र तक पहुँचने से पहले नौ सौ किलोमीटर बहती है और किसान उसकी राह देखते हैं",
    "ନଦୀ ପାହାଡ଼ରୁ ବାହାରି ସମୁଦ୍ରରେ ମିଶିବା ପୂର୍ବରୁ ଅନେକ ଦୂର ବହିଥାଏ ଓ ଚାଷୀମାନେ ବର୍ଷା ପାଇଁ ଅପେକ୍ଷା କରନ୍ତି ବୋଲି ଲୋକେ କହନ୍ତି",
    "Der Fluß fließt über neunhundert Kilometer, ehe er das Meer erreicht, und die Bauern warten jedes Jahr auf ihn",
])  # fmt: skip
def test_other_languages_with_spaces_between_words(line):
    prose = text(line)
    assert len(prose.ids) == len(line.split())  # vowel signs don't cut a word in two
    assert pair(line, line + " " + line.split()[0]).score == 1


@pytest.mark.parametrize("line", ["河流从山中流出，流经九百公里后入海。" * 3, "แม่น้ำไหลจากภูเขาลงสู่ทะเล" * 3, "川は山から流れて海に注ぐ。" * 3])
def test_languages_without_spaces_are_refused_in_words(line):
    with pytest.raises(SourceError, match="without spaces"):
        text(line)


def test_lookalike_letters_and_invisible_characters_are_put_right_and_counted():
    hidden = RIVER.replace("a", "\u0430").replace("river", "ri\u200bver")
    prose = text(hidden)
    assert compare_texts(prose, text(RIVER)).score == 1
    assert prose.lookalikes > 10 and prose.invisible == 1
    russian = text("река течёт с гор к морю и несёт воду полям на обоих берегах")
    assert russian.lookalikes == 0  # an honest alphabet is no trick
    assert text("क्\u200dष और न\u200cहीं").invisible == 0  # part of the spelling


def test_accents_written_in_two_ways_are_the_same():
    assert text("cafe\u0301").ids == text("café").ids


@pytest.mark.parametrize(("files", "says"), [({"a": ""}, "no words"), ({"a": "... — !"}, "no words"), ({"a": "a b " * 60_000}, "100,000")])
def test_what_cannot_be_compared_is_said(files, says):
    with pytest.raises(SourceError, match=says):
        prepare_text(files)


@pytest.mark.parametrize("nasty", ["“" * 200_000 + "a", '"a" ' * 40_000, "a’" * 90_000, "\u200b" * 300_000 + "a", "a b c " * 30_000, "\n" * 300_000 + "a"])
def test_hostile_texts_stay_fast(nasty):
    import time

    start = time.perf_counter()
    prose = text(nasty)
    compare_texts(prose, prose)
    assert time.perf_counter() - start < 6


# ---- the website's steps -----------------------------------------------------------------


def person(name, words, at=None, path="essay.docx"):
    return {"name": name, "submittedAt": at, "files": [{"path": path, "text": words}]}


FILL = [f"{MINE} Number {i} thinks of {w}." for i, w in enumerate(("salt", "glass", "paper", "copper"))]
CLASS = [person("asha", f"{OTHER}\n{RIVER}", "2026-03-01T09:00:00Z"), person("bilal", f"😀 {RIVER} Written by me.", "2026-03-01T12:00:00Z"),
         *(person(f"s{i}", " ".join(random.Random(i).sample(f.split(), len(f.split())))) for i, f in enumerate(FILL)),
         person("zoya", "")]  # fmt: skip


def run(people, given=()):
    asked = {"kind": "text", "submissions": people, "starter": [{"path": "q.txt", "text": g} for g in given]}
    count = json.loads(web.load([web.prepare_slice(json.dumps(asked))]))["pairs"]
    return json.loads(web.finish([web.compare_range(0, count)]))


def test_a_class_of_essays_gives_the_same_kind_of_result_as_programs():
    result = run(CLASS)
    assert result["failed"] == {"zoya": "There are no words in this text"}
    [first] = [p for p in result["pairs"] if p["review"]]
    assert {first["a"], first["b"]} == {"asha", "bilal"} and first["score"] > 0.8
    assert result["groups"]["0.50"] == [["asha", "bilal"]]
    detail = result["details"]['["asha","bilal"]']
    assert detail["summary"].startswith("High similarity (")
    assert any("3.0 hours before" in r["text"] for r in detail["reasons"])
    words = json.dumps(detail, ensure_ascii=False).lower()
    assert "asha" not in words and not any(b in words for b in BANNED)


def test_marked_characters_are_counted_as_javascript_does():
    detail = run(CLASS)["details"]['["asha","bilal"]']
    [region] = detail["regions"]
    b = CLASS[1]["files"][0]["text"].encode("utf-16-le")
    got = "".join(b[2 * s : 2 * e].decode("utf-16-le") for s, e in region["charsB"])
    assert got == RIVER[:-1]  # without its last full stop


def test_explaining_a_pair_later_gives_the_same():
    result = run(CLASS)
    p = next(p for p in result["pairs"] if p["review"])
    asked = {"kind": "text", "a": CLASS[0], "b": CLASS[1], "starter": [], "percentile": p["percentile"], "standout": p["standout"]}
    assert json.loads(web.explain_pair(json.dumps(asked))) == result["details"]['["asha","bilal"]']


def test_essays_are_compared_with_earlier_classes_too():
    run(CLASS)
    old = [person("omar (2025)", RIVER), person("pia (2025)", OTHER)]
    part = web.prepare_slice(json.dumps({"kind": "text", "submissions": old, "starter": []}))
    count = json.loads(web.load_earlier([part], json.dumps({p["name"]: 0 for p in old})))["pairs"]
    found = json.loads(web.finish_earlier([web.compare_earlier(0, count)]))
    assert ("bilal", "omar (2025)") in {(p["a"], p["b"]) for p in found["pairs"]}


def test_two_texts():
    both = json.loads(web.compare_essays(json.dumps({"a": person("A", RIVER), "b": person("B", RIVER + MINE)})))
    assert both["score"] == 1 and both["detail"]["text"]["shares"][0] == 1
    bad = json.loads(web.compare_essays(json.dumps({"a": person("A", ""), "b": person("B", MINE)})))
    assert bad["problems"] == {"a": "There are no words in this text"} and bad["score"] is None


def test_every_reason_is_free_of_verdicts():
    hidden = RIVER.replace("a", "\u0430")
    for a, b in [(RIVER, RIVER), (RIVER, MINE), (f"“{RIVER}” {MINE}", RIVER), (hidden, RIVER), (RIVER * 5, RIVER)]:
        said = web.compare_essays(json.dumps({"a": person("A", a), "b": person("B", b)})).lower()
        assert not any(word in json.dumps(json.loads(said)["detail"]["reasons"]) for word in BANNED)

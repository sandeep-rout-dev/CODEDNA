import { strToU8, zipSync } from "fflate";
import { expect, test } from "vitest";
import { joinPages, type Line, readDocument } from "./documents";
import { groupFiles } from "./group";
import { readClass, readUpload } from "./read";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"';
const p = (...runs: string[]) => `<w:p>${runs.join("")}</w:p>`;
const t = (text: string) => `<w:r><w:t xml:space="preserve">${text}</w:t></w:r>`;
export const docx = (body: string, more: Record<string, string> = {}) => zipSync(Object.fromEntries(
  Object.entries({ "[Content_Types].xml": "<Types/>", "word/document.xml": `<?xml version="1.0"?><w:document ${W}><w:body>${body}</w:body></w:document>`, ...more })
    .map(([k, v]) => [k, strToU8(v)])));
const text = async (bytes: Uint8Array, name = "a.docx") => {
  const read = await readDocument(name, bytes);
  return "text" in read ? read.text : `PROBLEM ${read.problem}`;
};

test("a Word file's paragraphs, with words split over several runs, tabs and line breaks", async () => {
  expect(await text(docx(p(t("The mon"), t("soon &amp; the sea")) + p() + p(t("one"), "<w:r><w:tab/><w:t>two</w:t><w:br/><w:t>three</w:t></w:r>")))).toBe("The monsoon & the sea\none two\nthree");
});

test("tables, text boxes and footnotes are read once; what a writer took out is not", async () => {
  const body = p(t("before"), `<mc:AlternateContent><mc:Choice><w:txbxContent>${p(t("in a box"))}</w:txbxContent></mc:Choice><mc:Fallback>${p(t("in a box"))}</mc:Fallback></mc:AlternateContent>`, t(" after"))
    + `<w:tbl><w:tr><w:tc>${p(t("cell"))}</w:tc></w:tr></w:tbl>` + p(`<w:del><w:r><w:delText>gone</w:delText></w:r></w:del>`, `<w:ins>${t("new")}</w:ins>`, `<w:r><w:instrText>PAGE 3</w:instrText></w:r>`);
  const notes = `<w:footnotes ${W}><w:footnote w:type="separator">${p(t("line"))}</w:footnote><w:footnote w:id="1">${p(t("a note"))}</w:footnote></w:footnotes>`;
  expect(await text(docx(body, { "word/footnotes.xml": notes }))).toBe("in a box\nbefore after\ncell\nnew\na note");
});

test("a paragraph in a quotation style is marked as one", async () => {
  expect(await text(docx(`<w:p><w:pPr><w:pStyle w:val="IntenseQuote"/></w:pPr>${t("Their words")}</w:p>${p(t("Mine"))}`))).toBe("> Their words\nMine");
});

test.each<[string, string, Uint8Array, RegExp]>([
  ["an old Word file", "a.doc", new Uint8Array([1]), /old Word file\. Save it as \.docx or PDF/], ["a protected one", "a.docx", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]), /password-protected/],
  ["no zip", "a.docx", strToU8("hello"), /damaged/], ["another zip", "a.docx", zipSync({ "x.txt": strToU8("x") }), /not a Word file/],
  ["broken XML", "a.docx", docx("<w:p>"), /damaged/], ["an entity bomb", "a.docx", zipSync({ "word/document.xml": strToU8('<!DOCTYPE x [<!ENTITY a "aaaa">]><x>&a;</x>') }), /damaged/],
  ["nothing in it", "a.docx", docx(p()), /has no text in it/], ["binary called text", "a.txt", new Uint8Array([1, 0, 2, 0, 3]), /is not text/], ["an empty text", "a.txt", new Uint8Array(), /no text/],
])("%s is named with the reason", async (_, name, bytes, says) => {
  expect(await text(bytes, name)).toMatch(says);
});

test("a very deep Word file doesn't overflow anything", async () => {
  expect(await text(docx("<w:ins>".repeat(3000) + p(t("deep")) + "</w:ins>".repeat(3000)))).toMatch(/deep|damaged/);
});

const line = (words: string, y: number, right = 500, size = 11): Line => ({ text: words, left: 50, right, y, size });
test("a PDF's lines become paragraphs, cut words are whole again, and heads and page numbers go", () => {
  const page = (n: number, ...body: Line[]) => [line("My essay", 800), ...body, line(`Page ${n}`, 40, 90)];
  expect(joinPages([
    page(1, line("The winds bring rain to the vil-", 700), line("lages of the coast. It falls for", 685)),
    page(2, line("weeks.", 700, 90), line("A well-", 660), line("Known man said so.", 645, 200)),
    page(3, line("A Heading", 700, 150, 16), line("The end.", 670, 120)),
  ])).toBe("The winds bring rain to the villages of the coast. It falls for weeks.\nA well- Known man said so.\nA Heading\nThe end.");
});

test("two pages are too few to know what stands on every page", () => {
  expect(joinPages([[line("Title", 800)], [line("Title", 800)]]).match(/Title/g)).toHaveLength(2);
});

const file = (name: string, bytes: Uint8Array | string) => new File([bytes as BlobPart], name);
const essay = docx(p(t("A river runs to the sea.")));
test("a zip of documents is a class of essays; one program makes it a class of programs", async () => {
  const essays = await readClass([file("c.zip", zipSync({ "asha/essay.docx": essay, "bilal.txt": strToU8("My text"), "dev/old.doc": strToU8("x"), "esha/photo.png": strToU8("x") }))]);
  expect(essays.kind).toBe("text");
  expect(groupFiles(essays.files, "text").map((d) => [d.name, d.languages, d.problem])).toEqual([
    ["asha", ["Word"], null], ["bilal.txt", ["Text"], null], ["dev", [], "old.doc is an old Word file. Save it as .docx or PDF"], ["esha", [], "No Word, PDF or text files"]]);
  const mixed = zipSync({ "asha/a.py": strToU8("x = 1"), "asha/report.docx": essay });
  expect((await readClass([file("c.zip", mixed)])).kind).toBe("code");
  expect((await readClass([file("c.zip", mixed)], { kind: "text" })).files.map((f) => f.text)).toEqual(["", "A river runs to the sea."]);
});

test("in a class of programs, documents are not opened", async () => {
  const found = await readUpload([file("c.zip", zipSync({ "asha/a.py": strToU8("x = 1"), "asha/r.pdf": strToU8("no pdf"), "asha/notes.txt": strToU8("hi") }))]);
  expect(found.map((f) => [f.path, f.text, f.problem])).toEqual([["asha/a.py", "x = 1", undefined], ["asha/r.pdf", "", undefined], ["asha/notes.txt", "", undefined]]);
});

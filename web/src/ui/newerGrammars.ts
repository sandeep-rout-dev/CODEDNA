/** Colours for the newer languages: small line-by-line readers, enough for keywords, strings and comments. */
import { StreamLanguage } from "@codemirror/language";
import { clike, csharp, kotlin } from "@codemirror/legacy-modes/mode/clike";
import { go } from "@codemirror/legacy-modes/mode/go";

const words = (text: string) => Object.fromEntries(text.split(" ").map((w) => [w, true]));

const php = clike({
  name: "php",
  keywords: words("abstract and array as break case catch class clone const continue declare default do echo else elseif endfor " +
    "endforeach endif endswitch endwhile extends final finally fn for foreach function global goto if implements include include_once " +
    "instanceof interface isset list match namespace new or print private protected public readonly require require_once return static " +
    "switch throw trait try unset use var while xor yield"),
  types: words("bool int float string void mixed iterable object callable self parent"),
  atoms: words("true false null TRUE FALSE NULL"),
  multiLineStrings: true,
  hooks: {
    $: (stream: { eatWhile(chars: RegExp): boolean }) => (stream.eatWhile(/[\w]/), "variable"),
    "#": (stream: { skipToEnd(): void }) => (stream.skipToEnd(), "comment"),
  },
});

const READERS = { csharp, go, php, kotlin };

export const grammarOf = (language: keyof typeof READERS) => StreamLanguage.define(READERS[language]);

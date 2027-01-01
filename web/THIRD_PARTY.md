# Third-party software

The website ships these libraries unmodified, except for one font, for the C and C++ compiler, whose headers and libraries for other processors are left out, and for the Java compiler and library, which are described next.

Programs in Java are compiled with parts of OpenJDK 25 (https://github.com/openjdk/jdk25u) under the GNU General Public License, version 2, with the Classpath Exception, and with TeaVM 0.17.0 (https://github.com/konsoletyper/teavm) and teavm-javac (https://github.com/konsoletyper/teavm-javac) under the Apache License 2.0. TeaVM and its library are modified. **The source of the OpenJDK parts is at https://codedna-ochre.vercel.app/java-source.zip**, and our changes and the script that builds everything are at https://github.com/sandeep-rout-dev/CODEDNA/tree/main/web/java.

 The headings are set in CodeDNA Display, a modified version of Hubot Sans: a plain zero, and only the widths and weights that the site uses. Copyright 2021 The Hubot Sans Project Authors; SIL Open Font License 1.1, the same text as under @fontsource-variable/hubot-sans below.

| Library | Version | Licence | Source |
|---|---|---|---|
| pyodide | 314.0.8 | MPL-2.0 | https://github.com/pyodide/pyodide |
| quickjs-emscripten-core | 0.32.0 | MIT | https://github.com/justjake/quickjs-emscripten |
| @jitl/quickjs-ffi-types | 0.32.0 | MIT | https://github.com/justjake/quickjs-emscripten |
| @jitl/quickjs-wasmfile-release-sync | 0.32.0 | MIT | https://github.com/justjake/quickjs-emscripten |
| @yowasp/clang | 22.0.0-git20695-13 | ISC, and Apache-2.0 WITH LLVM-exception | https://github.com/YoWASP/clang |
| sucrase | 3.35.1 | MIT | https://github.com/alangpierce/sucrase |
| node-inspect-extracted | 3.3.6 | MIT | https://github.com/hildjj/node-inspect-extracted |
| web-tree-sitter | 0.27.3 | MIT | https://github.com/tree-sitter/tree-sitter |
| tree-sitter-c | 0.24.1 | MIT | https://github.com/tree-sitter/tree-sitter-c |
| tree-sitter-cpp | 0.23.4 | MIT | https://github.com/tree-sitter/tree-sitter-cpp |
| tree-sitter-java | 0.23.5 | MIT | https://github.com/tree-sitter/tree-sitter-java |
| tree-sitter-javascript | 0.25.0 | MIT | https://github.com/tree-sitter/tree-sitter-javascript |
| tree-sitter-python | 0.25.0 | MIT | https://github.com/tree-sitter/tree-sitter-python |
| tree-sitter-typescript | 0.23.2 | MIT | https://github.com/tree-sitter/tree-sitter-typescript |
| tree-sitter-c-sharp | 0.25.1 | MIT | https://github.com/tree-sitter/tree-sitter-c-sharp |
| tree-sitter-go | 0.25.0 | MIT | https://github.com/tree-sitter/tree-sitter-go |
| tree-sitter-php | 0.24.1 | MIT | https://github.com/tree-sitter/tree-sitter-php |
| @tree-sitter-grammars/tree-sitter-kotlin | 1.1.0 | MIT | https://github.com/tree-sitter-grammars/tree-sitter-kotlin |
| react | 19.3.1 | MIT | https://github.com/react/react |
| react-dom | 19.3.1 | MIT | https://github.com/react/react |
| scheduler | 0.28.0 | MIT | https://github.com/react/react |
| fflate | 0.8.4 | MIT | https://github.com/101arrowz/fflate |
| idb | 8.0.4 | ISC | https://github.com/jakearchibald/idb |
| d3-force | 3.0.1 | ISC | https://github.com/d3/d3-force |
| d3-dispatch | 3.0.2 | ISC | https://github.com/d3/d3-dispatch |
| d3-quadtree | 3.0.2 | ISC | https://github.com/d3/d3-quadtree |
| d3-timer | 3.0.2 | ISC | https://github.com/d3/d3-timer |
| framer-motion | 15.0.3 | MIT | https://github.com/motiondivision/motion |
| motion-dom | 15.0.3 | MIT | https://github.com/motiondivision/motion |
| motion-utils | 15.0.0 | MIT | https://github.com/motiondivision/motion |
| @codemirror/view | 6.44.3 | MIT | https://github.com/codemirror/view |
| @codemirror/state | 6.7.6 | MIT | https://github.com/codemirror/state |
| @codemirror/language | 6.13.1 | MIT | https://github.com/codemirror/language |
| @codemirror/lang-python | 6.2.1 | MIT | https://github.com/codemirror/lang-python |
| @codemirror/lang-java | 6.0.3 | MIT | https://github.com/codemirror/lang-java |
| @codemirror/lang-cpp | 6.0.3 | MIT | https://github.com/codemirror/lang-cpp |
| @codemirror/lang-javascript | 6.2.5 | MIT | https://github.com/codemirror/lang-javascript |
| @codemirror/legacy-modes | 6.5.5 | MIT | https://github.com/codemirror/legacy-modes |
| @codemirror/autocomplete | 6.20.4 | MIT | https://github.com/codemirror/autocomplete |
| @codemirror/lint | 6.9.8 | MIT | https://github.com/codemirror/lint |
| @codemirror/commands | 6.11.2 | MIT | https://github.com/codemirror/commands |
| @lezer/common | 1.5.7 | MIT | https://github.com/lezer-parser/common |
| @lezer/lr | 1.4.14 | MIT | https://github.com/lezer-parser/lr |
| @lezer/highlight | 1.2.5 | MIT | https://github.com/lezer-parser/highlight |
| @lezer/python | 1.1.22 | MIT | https://github.com/lezer-parser/python |
| @lezer/java | 1.2.4 | MIT | https://github.com/lezer-parser/java |
| @lezer/cpp | 1.1.6 | MIT | https://github.com/lezer-parser/cpp |
| @lezer/javascript | 1.5.8 | MIT | https://github.com/lezer-parser/javascript |
| style-mod | 4.1.5 | MIT | https://github.com/marijnh/style-mod |
| w3c-keyname | 2.2.8 | MIT | https://github.com/marijnh/w3c-keyname |
| crelt | 1.0.7 | MIT | https://github.com/marijnh/crelt |
| @marijn/find-cluster-break | 1.0.4 | MIT | https://github.com/marijnh/find-cluster-break |
| pdfjs-dist | 6.5.438 | Apache-2.0 | https://github.com/mozilla/pdf.js |
| harper.js | 3.2.0 | Apache-2.0 | https://github.com/Automattic/harper |
| cytoscape | 3.35.1 | MIT | https://github.com/cytoscape/cytoscape.js |
| @fontsource/inter | 5.3.2 | OFL-1.1 | https://github.com/fontsource/font-files |
| @fontsource-variable/hubot-sans | 5.3.1 | OFL-1.1 | https://github.com/fontsource/font-files |
| @fontsource/ibm-plex-mono | 5.3.2 | OFL-1.1 | https://github.com/fontsource/font-files |

Pyodide includes the Python interpreter and standard library, built with Emscripten and musl libc.
Python itself uses bzip2, expat, libffi, libmpdec, mimalloc, SQLite (public domain), XZ Utils (0BSD),
zlib and Zstandard. Pyodide's own source code is available at the address above under the Mozilla
Public License 2.0.

The site's "Software used" page shows this list followed by every licence in full.

# Java in the Code Tester

Everything here makes `built/`, which the website ships. Vercel has no Java, so the result is kept in the repository.

| Made | What it is |
|---|---|
| `built/java.gz` | `compiler.wasm` (Java's own compiler and TeaVM, which turns class files into WebAssembly), `sdk.bin` (the library as the compiler sees it), `runtime.bin` (the library that goes into programs) and `gaps.json` (what real Java has and this library lacks) |
| `built/runtime.js` | TeaVM's loader, without making code from text, because the sealed area forbids that |
| `../public/java-source.zip` | The source of the parts of OpenJDK inside `compiler.wasm` and `runtime.bin`. Their licence asks for it |

To build: `JAVA_HOME=<JDK 25> ./build.sh <work folder>`. It takes a few minutes and about 2 GB, and reads TeaVM 0.17.0, teavm-javac `b89345a` and OpenJDK 25.

## What is changed, and why

- `patches/library.patch`: the same order of maps, sets and queues as in Java, Java's number formats (`%e`, `%g`, rounding), Java's texts for common errors, and some missing methods.
- `patches/compiler.patch`: a crash isn't dropped because its result is unused, an array error says which index it was, and `%` is exact for decimals.
- `src/`: classes of our own. `TScanner` and `TRandom` follow Java's documentation. `TPrecise` computes `sin`, `exp`, `pow` and others with twice the digits and rounds at the end, so that every browser gives the same.
- From OpenJDK, adapted by `build.sh`: `FdLibm`, `DoubleToDecimal`, `FloatToDecimal`, `ToDecimal` and `MathUtils`.

Where Java's own text for an error isn't copied, the message is the character U+0002. If a program prints it, the Code Tester says that the program can't be run here, and doesn't judge it.

After a change, run `node ../../bench/java.mjs`, which compares with real Java.

## Licences

OpenJDK's parts are under the GNU General Public License, version 2, with the Classpath Exception. TeaVM and teavm-javac are under the Apache License 2.0, and our changes to them as well. All texts are on the site's "Software used" page.

#!/usr/bin/env bash
# Builds what the Code Tester needs for Java from source: see README.md. Takes a few minutes and about 2 GB.
# Needs JDK 25, git, curl, unzip and node.    JAVA_HOME=... ./build.sh <work folder>
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && (pwd -W 2>/dev/null || pwd))
mkdir -p "$1"; WORK=$(cd "$1" && (pwd -W 2>/dev/null || pwd)); cd "$WORK"
case "$(uname -s)" in MINGW*|MSYS*) SEP=';' ;; *) SEP=: ;; esac
COMMIT=b89345a VERSION=0.17.0 MAVEN=https://repo1.maven.org/maven2/org/teavm
export GRADLE_USER_HOME="$WORK/gradle"
J="$JAVA_HOME/bin"

# 1. The sources, with our changes
[ -d src ] || git clone -q https://github.com/konsoletyper/teavm-javac.git src
git -C src checkout -q $COMMIT
rm -rf patched; mkdir patched
for part in teavm-classlib teavm-core; do
  [ -f $part.jar ] || curl -sfL -o $part.jar $MAVEN/$part/$VERSION/$part-$VERSION-sources.jar
  unzip -qo $part.jar -d patched/$part
done
(cd patched && git init -q . && git config core.autocrlf false && git apply "$HERE/patches/library.patch" "$HERE/patches/compiler.patch")
changed() { sed -n 's|^+++ b/||p' "$HERE/patches/$1.patch" | tr -d '\r'; }

jar() { find gradle/caches/modules-2 -name "$1-$VERSION.jar" | head -1; }
ALL() { find gradle/caches/modules-2 -name '*.jar' | grep -v sources | grep -E 'asm|teavm' | tr '\n' "$SEP"; }

# 2. The library: changed classes and our own
(cd src && ./gradlew --no-daemon -q :compiler:classes :compiler:classlibEmuClasses :compiler:buildTeaVMClassLib)
[ -f teavm-classlib-original.jar ] || cp "$(jar teavm-classlib)" teavm-classlib-original.jar
rm -rf classes pack; mkdir classes pack
# Java's own maths, so that every browser gives the same digits as Java
mkdir -p maths; sed 's/^package java.lang;/package org.teavm.classlib.java.lang;/; s/\bclass FdLibm\b/class TFdLibm/; s/\bFdLibm()/TFdLibm()/; s/Math\.powerOfTwoD(/Math.scalb(1.0, /' \
  "$(ls -d src/javac/build/jdk/*/src/java.base/share/classes/java/lang/FdLibm.java)" > maths/TFdLibm.java
for name in DoubleToDecimal FloatToDecimal ToDecimal MathUtils; do
  sed -E 's/^package .*;/package org.teavm.classlib.java.lang;/; /^import (jdk|sun)\./d; s/^import static java.lang.Math.multiplyHigh;/import static org.teavm.classlib.java.lang.TDecimalHelp.multiplyHigh;/
    s/^import static jdk.internal.math.MathUtils/import static org.teavm.classlib.java.lang.TMathUtils/; s/\b(DoubleToDecimal|FloatToDecimal|ToDecimal)\b/T\1/g; s/class MathUtils|private MathUtils/&_/; s/MathUtils_/TMathUtils/
    s/JavaLangAccess JLA = .*/TDecimalHelp JLA = new TDecimalHelp();/; s/\bFormattedFPDecimal\b/TDecimalHelp/g; s/new String\(str, 0, size, ISO_8859_1.INSTANCE\)/TDecimalHelp.text(str, size)/; s/s.getBytes\(0, length, str, index\)/TDecimalHelp.copy(s, str, index)/' \
    "$(ls -d src/javac/build/jdk/*/src/java.base/share/classes/jdk/internal/math/$name.java)" > maths/T$name.java
done
{ ls maths/*.java; changed library | sed 's|^|patched/|'; changed compiler | grep -E 'runtime/|WasmRuntime' | sed 's|^|patched/|'; find "$HERE/src" -name '*.java'; } > files.txt
"$J/javac" -nowarn -proc:none -cp "$(ALL)" -d classes @files.txt
cp teavm-classlib-original.jar library.jar; "$J/jar" uf library.jar -C classes org

# 3. The compiler. Our versions of its classes go into the work folder's own copy of its library, because the
#    build finds that one first. The copy is made from the original each time. LIBRARY_ONLY=1 leaves this step out.
if [ -z "${LIBRARY_ONLY:-}" ]; then
CORE=$(jar teavm-core)
[ -f teavm-core-original.jar ] || cp "$CORE" teavm-core-original.jar
rm -rf core-src core; mkdir core-src core
changed compiler | while read -r file; do mkdir -p "core-src/$(dirname "$file")"; sed 's/com\.carrotsearch\.hppc/org.teavm.hppc/' "patched/$file" > "core-src/$file"; done
"$J/javac" -nowarn -proc:none -cp "$(ALL)" -d core $(find core-src -name '*.java')
cp teavm-core-original.jar "$CORE"
"$J/jar" uf "$CORE" -C core org
cp library.jar "$(jar teavm-classlib)" # the compiler writes constants such as "" + 0.1 itself
(cd src && ./gradlew --no-daemon -q :compiler:buildWasmGC --rerun)
fi

# 4. What the website needs
"$J/javac" -cp "$(jar teavm-bootstrap-compiler)" -d pack "$HERE/Pack.java"
"$J/java" -cp "pack$SEP$(jar teavm-bootstrap-compiler)" Pack src/compiler/build/classlib/runtime-classlib-teavm.bin classes runtime.bin
"$J/java" -cp "src/compiler/build/classes/java/main$SEP$(ALL)" org.teavm.javac.StdlibConverter sdk.bin library.jar "$(jar teavm-jso)" "$(jar teavm-jso-apis)" src/compiler/build/classes/java/classlibEmu
cp src/compiler/build/generated/teavm/wasm-gc/compiler.wasm compiler.wasm
cp src/compiler/build/generated/teavm/wasm-gc/compiler.wasm-runtime.js runtime.js
"$J/javac" -cp "$(jar teavm-bootstrap-compiler)" -d pack "$HERE/Gaps.java"
"$J/java" -cp "pack$SEP$(jar teavm-bootstrap-compiler)" Gaps sdk.bin gaps.json
ls -l sdk.bin runtime.bin compiler.wasm runtime.js | awk '{print $5, $NF}'
# The licence of OpenJDK asks for the source of what we ship from it
(cd src/javac/build/jdk/*/ && "$J/jar" --create --no-manifest --file "$HERE/../public/java-source.zip" LICENSE ADDITIONAL_LICENSE_INFO ASSEMBLY_EXCEPTION README.md make/langtools/tools \
  src/jdk.compiler/share/classes src/java.compiler/share/classes src/jdk.internal.opt/share/classes src/java.base/share/classes/jdk/internal/jmod src/java.base/share/classes/jdk/internal/math src/java.base/share/classes/java/lang/FdLibm.java)
(cd "$HERE" && node --liftoff-only finish.mjs "$WORK")

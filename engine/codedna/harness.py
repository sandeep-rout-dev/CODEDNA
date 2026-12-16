"""Turn "write this function" answers in Java, C and C++ into runnable programs.

The parameter and return types come from the student's own function, read with
tree-sitter. Values travel as plain tokens (text as hex), so one compiled program can run
every case:

    int      -> 5                 bool     -> 1 or 0
    double   -> 2.5               string   -> hex of its UTF-8 bytes, "-" when empty
    array    -> its length, then its items

A function that returns nothing is judged by its first array after the call, which is
what an in-place sort or reverse needs.
"""

import re
from dataclasses import dataclass

from .parsing import parse

MARKER = "@@CODEDNA-RESULT@@"


class SignatureError(ValueError):
    """The student's function is missing, or uses a type the harness cannot pass."""


@dataclass(frozen=True)
class Type:
    kind: str  # int, double, bool, string, char, array, pointer or void
    native: str  # as the student wrote it, without const and &
    item: object = None  # Type of the items of an array or pointer


@dataclass(frozen=True)
class Signature:
    returns: Type
    params: list
    prefix: str  # how to reach the function: "", "Main." or "new Main()."


SCALARS = {
    "java": {"int": "int", "long": "int", "short": "int", "byte": "int", "Integer": "int",
             "Long": "int", "Short": "int", "Byte": "int", "double": "double", "float": "double",
             "Double": "double", "Float": "double", "boolean": "bool", "Boolean": "bool",
             "char": "char", "Character": "char", "String": "string", "void": "void"},
    "c": {"double": "double", "float": "double", "bool": "bool", "_Bool": "bool", "char": "char",
          "void": "void", "string": "string", "std::string": "string"},
}  # fmt: skip
C_INT = re.compile(r"^(?:unsigned |signed )?(?:(?:int|short|long)(?: (?:int|long))*)$|^(?:un)?signed$"
                   r"|^(?:std::)?(?:size_t|u?int(?:8|16|32|64)_t)$")  # fmt: skip


def read_type(written, language):
    """Parse a type as the student wrote it."""
    name = " ".join(re.sub(r"\b(const|final|static|inline|struct)\b", " ", written).split())
    name = re.sub(r"\s*([*&<>\[\],])\s*", r"\1", name).rstrip("&")
    if language == "java":
        if name.endswith("[]"):
            return Type("array", name, read_type(name[:-2], language))
        generic = re.match(r"^(?:java\.util\.)?(List|ArrayList)<(.+)>$", name)
        if generic:
            return Type("array", name, read_type(generic.group(2), language))
        table = SCALARS["java"]
    else:
        if name.endswith("*"):
            item = read_type(name[:-1], language)
            return Type("string", name) if item.kind == "char" else Type("pointer", name, item)
        generic = re.match(r"^(?:std::)?vector<(.+)>$", name)
        if generic:
            return Type("array", name, read_type(generic.group(1), language))
        if C_INT.match(name):
            return Type("int", name)
        table = SCALARS["c"]
    if name not in table:
        raise SignatureError(f"The type '{written.strip()}' is not supported in function tasks")
    return Type(table[name], name)


# ---- reading the signature -------------------------------------------------------------


def _text(node):
    return node.text.decode("utf8", "replace") if node is not None else ""


def _walk(node, owner=""):
    """(node, enclosing class name) for every node."""
    stack = [(node, owner)]
    while stack:
        current, name = stack.pop()
        yield current, name
        inside = name
        if current.type in ("class_declaration", "class_specifier", "struct_specifier"):
            inside = _text(current.child_by_field_name("name"))
        stack.extend((c, inside) for c in reversed(current.named_children))


def find_signature(source, language, function):
    root = parse(source, language).root_node
    for node, owner in _walk(root):
        if language == "java":
            if node.type != "method_declaration" or _text(
                    node.child_by_field_name("name")) != function:  # fmt: skip
                continue
            params = []
            for p in node.child_by_field_name("parameters").named_children:
                if p.type != "formal_parameter":
                    raise SignatureError("Variable-length parameters are not supported")
                dims = _text(p.child_by_field_name("dimensions"))
                params.append(read_type(_text(p.child_by_field_name("type")) + dims, language))
            static = any(c.type == "modifiers" and "static" in _text(c).split()
                         for c in node.children)  # fmt: skip
            prefix = f"{owner}." if static else f"new {owner}()."
            return Signature(read_type(_text(node.child_by_field_name("type")), language),
                             params, prefix if owner else "")  # fmt: skip
        if node.type != "function_definition":
            continue
        declarator, stars = node.child_by_field_name("declarator"), ""
        while declarator is not None and declarator.type in ("pointer_declarator",
                                                             "reference_declarator"):  # fmt: skip
            stars += "*" if declarator.type == "pointer_declarator" else ""
            inner = declarator.child_by_field_name("declarator")
            declarator = inner if inner is not None else next(iter(declarator.named_children), None)
        if declarator is None or declarator.type != "function_declarator" or _text(
                declarator.child_by_field_name("declarator")) != function:  # fmt: skip
            continue
        params = []
        for p in declarator.child_by_field_name("parameters").named_children:
            if p.type not in ("parameter_declaration", "optional_parameter_declaration"):
                continue
            base, shape = _text(p.child_by_field_name("type")), p.child_by_field_name("declarator")
            if base == "void" and shape is None:
                continue
            around = _text(shape)
            params.append(read_type(base + "*" * (around.count("*") + around.count("[")), language))
        return Signature(read_type(_text(node.child_by_field_name("type")) + stars, language),
                         params, f"{owner}()." if owner else "")  # fmt: skip
    raise SignatureError(f"No function named '{function}' was found")


# ---- values as tokens ------------------------------------------------------------------


def encode(value, kind):
    """A JSON value as tokens for a parameter of this type."""
    if kind.kind == "int" and isinstance(value, int) and not isinstance(value, bool):
        return [str(value)]
    if kind.kind == "double" and isinstance(value, (int, float)) and not isinstance(value, bool):
        return [repr(float(value))]
    if kind.kind == "bool" and isinstance(value, bool):
        return ["1" if value else "0"]
    if isinstance(value, str) and (kind.kind == "string" or (kind.kind == "char" and len(value) == 1)):
        return [value.encode().hex() or "-"]
    if kind.kind in ("array", "pointer") and isinstance(value, list):
        return [str(len(value)), *(t for v in value for t in encode(v, kind.item))]
    raise ValueError(f"The argument {value!r} does not fit a parameter of type '{kind.native}'")


def decode(tokens, kind):
    """The JSON value a harness printed; `tokens` is an iterator."""
    token = next(tokens)
    if token == "null":
        return None
    if kind.kind == "int":
        return int(token)
    if kind.kind == "double":
        return float(token)
    if kind.kind == "bool":
        return token == "1"
    if kind.kind in ("string", "char"):
        return "" if token == "-" else bytes.fromhex(token).decode("utf8", "replace")
    return [decode(tokens, kind.item) for _ in range(int(token))]


def build(source, language, function):
    """(program, signature, type of the judged result) for one student's answer."""
    if language == "java" and not re.search(r"\b(class|interface|enum|record)\s+\w+", source):
        source = "class Answer {\n" + source + "\n}"  # a bare method
    signature = find_signature(source, language, function)
    result = signature.returns
    judged = None  # index of the parameter judged when nothing is returned
    if result.kind == "void":
        judged = next((i for i, p in enumerate(signature.params)
                       if p.kind in ("array", "pointer")), None)  # fmt: skip
        if judged is None:
            raise SignatureError("The function returns nothing and has no array to check")
        result = signature.params[judged]
    elif result.kind == "pointer":
        raise SignatureError("A returned pointer has no known length, so it cannot be checked")
    make = {"java": _java, "c": _c, "cpp": _cpp}[language]
    return make(source, function, signature, judged), signature, result


# ---- Java ------------------------------------------------------------------------------

JAVA_PARSE = {"int": "Integer.parseInt", "Integer": "Integer.parseInt", "long": "Long.parseLong",
              "Long": "Long.parseLong", "short": "Short.parseShort", "Short": "Short.parseShort",
              "byte": "Byte.parseByte", "Byte": "Byte.parseByte", "double": "Double.parseDouble",
              "Double": "Double.parseDouble", "float": "Float.parseFloat",
              "Float": "Float.parseFloat"}  # fmt: skip
JAVA_HELPERS = """
  static java.util.StringTokenizer in;
  static String next() { return in.nextToken(); }
  static String text(String h) {
    if (h.equals("-")) return "";
    byte[] b = new byte[h.length() / 2];
    for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(h.substring(2 * i, 2 * i + 2), 16);
    return new String(b, java.nio.charset.StandardCharsets.UTF_8);
  }
  static void write(Object v, StringBuilder o) {
    if (v == null) o.append("null ");
    else if (v instanceof Boolean) o.append((Boolean) v ? "1 " : "0 ");
    else if (v instanceof String || v instanceof Character) {
      byte[] b = v.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
      if (b.length == 0) o.append('-');
      for (byte x : b) o.append(String.format("%02x", x & 255));
      o.append(' ');
    } else if (v instanceof java.util.Collection) {
      o.append(((java.util.Collection<?>) v).size()).append(' ');
      for (Object x : (java.util.Collection<?>) v) write(x, o);
    } else if (v.getClass().isArray()) {
      int n = java.lang.reflect.Array.getLength(v);
      o.append(n).append(' ');
      for (int i = 0; i < n; i++) write(java.lang.reflect.Array.get(v, i), o);
    } else o.append(v).append(' ');
  }
"""


def _java(source, function, signature, judged):
    readers = []

    def read(t):
        if t.kind == "bool":
            return 'next().equals("1")'
        if t.kind == "string":
            return "text(next())"
        if t.kind == "char":
            return "text(next()).charAt(0)"
        if t.kind != "array":
            return f"{JAVA_PARSE[t.native]}(next())"
        item, name = read(t.item), f"read{len(readers)}"
        if t.native.endswith("[]"):
            base = t.native[: t.native.index("[")]
            extra = "[]" * (t.native.count("[]") - 1)
            make = f"{t.native} a = new {base}[n]{extra};"
            put = f"a[i] = {item};"
        else:
            make = f"java.util.ArrayList<{t.item.native}> a = new java.util.ArrayList<>();"
            put = f"a.add({item});"
        readers.append(f"  static {_java_name(t)} {name}() {{ int n = Integer.parseInt(next()); "
                       f"{make} for (int i = 0; i < n; i++) {put} return a; }}\n")  # fmt: skip
        return f"{name}()"

    lines = [f"    {_java_name(t)} a{i} = {read(t)};\n" for i, t in enumerate(signature.params)]
    call = f"{signature.prefix}{function}({', '.join(f'a{i}' for i in range(len(lines)))})"
    run = f"    Object r = {call};\n" if judged is None else f"    {call};\n    Object r = a{judged};\n"
    # Only one public class is allowed per file, and it must be the one that runs.
    source = re.sub(r"\bpublic\s+((?:(?:final|abstract)\s+)*(?:class|interface|enum|record)\b)",
                    r"\1", source)  # fmt: skip
    return (source + "\n\npublic class CodednaHarness {" + JAVA_HELPERS + "".join(readers)
            + "  public static void main(String[] args) throws Exception {\n"
              "    java.util.Scanner all = new java.util.Scanner(System.in).useDelimiter(\"\\\\A\");\n"
              '    in = new java.util.StringTokenizer(all.hasNext() ? all.next() : "");\n'
            + "".join(lines) + run
            + "    StringBuilder o = new StringBuilder(); write(r, o);\n"
              f'    System.out.println("\\n{MARKER}\\n" + o);\n  }}\n}}\n')  # fmt: skip


def _java_name(t):
    return re.sub(r"(?<![\w.])(List|ArrayList)<", r"java.util.\1<", t.native)


# ---- C and C++ -------------------------------------------------------------------------

C_HELPERS = r"""#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static char *cdna_all;
static char *cdna_next(void) {
  if (!cdna_all) {
    size_t n = 0, cap = 1 << 16, got;
    cdna_all = (char *)malloc(cap + 1);
    while ((got = fread(cdna_all + n, 1, cap - n, stdin)) > 0) {
      n += got;
      if (n == cap) { cap *= 2; cdna_all = (char *)realloc(cdna_all, cap + 1); }
    }
    cdna_all[n] = 0;
    return strtok(cdna_all, " \r\n");
  }
  return strtok(0, " \r\n");
}
static char *cdna_text(void) {
  char *h = cdna_next();
  size_t n = strcmp(h, "-") ? strlen(h) / 2 : 0, i;
  char *s = (char *)calloc(2 * n + 256, 1);
  for (i = 0; i < n; i++) { unsigned x; sscanf(h + 2 * i, "%2x", &x); s[i] = (char)x; }
  return s;
}
static void cdna_put_text(const char *s, size_t n) {
  size_t i;
  if (!n) printf("-");
  for (i = 0; i < n; i++) printf("%02x", (unsigned char)s[i]);
  printf(" ");
}
"""
CPP_HELPERS = r"""#include <string>
#include <vector>
#include <iostream>
namespace cdna {
template <class T> struct In { static T get() { return (T)strtoll(cdna_next(), 0, 10); } };
template <> struct In<double> { static double get() { return strtod(cdna_next(), 0); } };
template <> struct In<float> { static float get() { return (float)strtod(cdna_next(), 0); } };
template <> struct In<bool> { static bool get() { return cdna_next()[0] == '1'; } };
template <> struct In<char> { static char get() { return cdna_text()[0]; } };
template <> struct In<std::string> {
  static std::string get() {
    char *h = cdna_next();
    std::string s;
    if (strcmp(h, "-")) for (size_t i = 0; h[i]; i += 2) { unsigned x; sscanf(h + i, "%2x", &x); s += (char)x; }
    return s;
  }
};
template <class T> struct In<std::vector<T> > {
  static std::vector<T> get() {
    long long n = strtoll(cdna_next(), 0, 10);
    std::vector<T> v;
    for (long long i = 0; i < n; i++) v.push_back(In<T>::get());
    return v;
  }
};
template <class T> struct Out { static void put(T v) { std::cout << (long long)v << " "; } };
template <> struct Out<double> { static void put(double v) { printf("%.17g ", v); } };
template <> struct Out<float> { static void put(float v) { printf("%.9g ", v); } };
template <> struct Out<char> { static void put(char v) { cdna_put_text(&v, 1); } };
template <> struct Out<std::string> { static void put(const std::string &v) { cdna_put_text(v.data(), v.size()); } };
template <class T> struct Out<std::vector<T> > {
  static void put(const std::vector<T> &v) {
    std::cout << v.size() << " ";
    for (size_t i = 0; i < v.size(); i++) Out<T>::put(v[i]);
  }
};
}
"""


def _wrap_c(source, helpers, main):
    """Helpers come first, so the student's own macros cannot change them."""
    return f"{helpers}#define main cdna_student_main\n{source}\n#undef main\n{main}"


def _c_read(t):
    return {"int": f"({t.native})strtoll(cdna_next(), 0, 10)", "string": "cdna_text()",
            "double": f"({t.native})strtod(cdna_next(), 0)", "char": "cdna_text()[0]",
            "bool": "cdna_next()[0] == '1'"}.get(t.kind)  # fmt: skip


def _c_write(t, value):
    return {"int": f'printf("%lld ", (long long)({value}));', "double":
            f'printf("%.17g ", (double)({value}));', "bool": f'printf("%d ", ({value}) ? 1 : 0);',
            "string": f"{{ const char *s_ = {value}; if (s_) cdna_put_text(s_, strlen(s_)); "
                      'else printf("null "); }',
            "char": f"{{ char c_ = {value}; cdna_put_text(&c_, 1); }}"}.get(t.kind)  # fmt: skip


def _c(source, function, signature, judged):
    lines = []
    for i, t in enumerate(signature.params):
        if t.kind == "pointer":
            item = _c_read(t.item)
            if item is None:
                raise SignatureError(f"The type '{t.native}' is not supported in function tasks")
            lines.append(f"  long n{i} = atol(cdna_next()), k{i}; {t.native} a{i} = ({t.native})"
                         f"malloc(sizeof(*a{i}) * (n{i} + 1)); for (k{i} = 0; k{i} < n{i}; k{i}++) "
                         f"a{i}[k{i}] = {item};\n")  # fmt: skip
        else:
            lines.append(f"  {t.native} a{i} = {_c_read(t)};\n")
    call = f"{function}({', '.join(f'a{i}' for i in range(len(lines)))})"
    if judged is None:
        run = f"  {signature.returns.native} r_ = {call};\n"
        show = _c_write(signature.returns, "r_")
    else:
        run, item = f"  {call};\n", signature.params[judged].item
        show = (f'printf("%ld ", n{judged}); for (k{judged} = 0; k{judged} < n{judged}; k{judged}++) '
                + _c_write(item, f"a{judged}[k{judged}]"))  # fmt: skip
    main = (f"signed main(void) {{\n{''.join(lines)}{run}"
            f'  printf("\\n{MARKER}\\n");\n  {show}\n  return 0;\n}}\n')  # fmt: skip
    return _wrap_c(source, C_HELPERS + "#include <stdbool.h>\n", main)


def _cpp_name(t):
    return re.sub(r"(?<![\w:])(vector<|string\b)", r"std::\1", t.native)


def _cpp(source, function, signature, judged):
    lines, names = [], []
    for i, t in enumerate(signature.params):
        if t.kind == "pointer":
            lines.append(f"  auto a{i} = cdna::In<std::vector<{_cpp_name(t.item)}> >::get();\n")
            names.append(f"a{i}.data()")
        elif t.kind == "string" and t.native.endswith("*"):
            lines.append(f"  char *a{i} = cdna_text();\n")
            names.append(f"a{i}")
        else:
            lines.append(f"  {_cpp_name(t)} a{i} = cdna::In<{_cpp_name(t)} >::get();\n")
            names.append(f"a{i}")
    call = f"{signature.prefix}{function}({', '.join(names)})"
    if judged is not None:
        item = _cpp_name(signature.params[judged].item)
        run, show = f"  {call};\n", f"cdna::Out<std::vector<{item}> >::put(a{judged});"
    elif signature.returns.native.endswith("*"):
        run, show = f"  const char *r_ = {call};\n", "cdna_put_text(r_, strlen(r_));"
    else:
        name = _cpp_name(signature.returns)
        run, show = f"  {name} r_ = {call};\n", f"cdna::Out<{name} >::put(r_);"
    main = (f"signed main() {{\n{''.join(lines)}{run}"
            f'  std::cout << "\\n{MARKER}\\n";\n  {show}\n  std::cout << std::endl;\n  return 0;\n}}\n')  # fmt: skip
    return _wrap_c(source, C_HELPERS + CPP_HELPERS, main)

"""Lower a tree-sitter syntax tree into the language-neutral IR.

Each handler returns a *list* of IR nodes, so one construct can vanish (imports), map to
one node (an addition) or expand to several (a `for` loop). Unknown constructs are
transparent: we keep whatever we recognise inside them.
"""

import re

from .ir import STRING, Node, message_values
from .parsing import SourceError

# fmt: off
BINARY = {
    "+": "ADD", "-": "SUB", "*": "MUL", "/": "DIV", "//": "DIV", "%": "MOD", "**": "POW",
    "&": "BIT", "|": "BIT", "^": "BIT", "<<": "BIT", ">>": "BIT", ">>>": "BIT",
    "<": "CMP", ">": "CMP", "<=": "CMP", ">=": "CMP",
    "==": "EQ", "!=": "EQ", "===": "EQ", "!==": "EQ", "is": "EQ", "is not": "EQ", "<>": "EQ",
    "&&": "LOGIC", "||": "LOGIC", "and": "LOGIC", "or": "LOGIC", "??": "LOGIC",
    "in": "CONTAINS", "not in": "CONTAINS", "instanceof": "CONTAINS",
}

# Library calls that mean the same thing in different languages.
OUTPUT = {"print", "printf", "println", "puts", "putchar"}
INPUT = {"input", "nextInt", "nextLine", "nextDouble", "nextLong", "next", "readLine",
         "readline", "prompt", "getchar"}
CAST = {"int", "float", "str", "bool", "list", "Number", "String", "parseInt", "parseFloat",
        "parseDouble", "parseLong", "valueOf", "to_string", "toString", "stoi", "floor",
        "trunc", "strip", "trim", "getAsInt", "getAsLong", "getAsDouble", "intValue"}
REDUCERS = {"sum", "max", "min"}
STREAM_STEPS = {"mapToInt", "mapToLong", "mapToDouble", "boxed"}
MEMBERSHIP = {"containsKey", "has", "contains", "includes"}
LENGTH = {"len", "size", "length", "strlen"}
APPEND = {"append", "push_back", "emplace_back", "push", "add", "offer"}
COLLECTION = re.compile(r"List|Map|Set|Array|Deque|Queue|Stack|vector|map|set|list|deque")
NAMESPACES = {"math", "console", "self", "this", "cls", "std"}
READERS = {"Scanner", "BufferedReader", "InputStreamReader"}

# Syntax node types, grouped by how they are lowered.
DROPPED = {
    "comment", "line_comment", "block_comment", "hash_bang_line", "preproc_include",
    "preproc_def", "preproc_function_def", "preproc_call", "preproc_directive",
    "using_declaration", "alias_declaration", "type_definition",
    "import_statement", "import_from_statement", "future_import_statement",
    "import_declaration", "package_declaration", "modifiers", "type", "decorator",
    "pass_statement", "empty_statement", "template_parameter_list", "type_parameters",
    "access_specifier", "superclass", "super_interfaces", "base_class_clause",
    "global_statement", "nonlocal_statement", "export_clause",
    "annotation", "marker_annotation", "type_arguments", "template_argument_list",
}
LITERALS = {
    "number", "integer", "float", "number_literal", "decimal_integer_literal",
    "hex_integer_literal", "octal_integer_literal", "binary_integer_literal",
    "decimal_floating_point_literal", "true", "false", "none", "null", "null_literal",
    "nullptr", "undefined", "char_literal", "character_literal", "regex",
    "sizeof_expression", "ellipsis", "class_literal",
}
STRINGS = {"string", "string_literal", "concatenated_string", "template_string",
           "raw_string_literal"}
NAMES = {"identifier", "this", "qualified_identifier", "super",
         "shorthand_property_identifier", "shorthand_property_identifier_pattern"}
COLLECTIONS = {"list", "dictionary", "set", "array", "object", "array_initializer",
               "initializer_list"}
INDEXES = {"subscript", "subscript_expression", "array_access"}
FIELDS = {"attribute", "member_expression", "field_expression", "field_access"}
FUNCTIONS = {
    "function_definition", "function_declaration", "function_expression", "arrow_function",
    "method_declaration", "method_definition", "constructor_declaration", "lambda",
    "lambda_expression", "generator_function", "generator_function_declaration",
}
BODIES = {"block", "compound_statement", "statement_block", "constructor_body", "try_statement"}
COMPREHENSIONS = {"list_comprehension", "set_comprehension", "dictionary_comprehension",
                  "generator_expression"}
SIMPLE = {"return_statement": "RETURN", "yield": "RETURN", "break_statement": "BREAK",
          "continue_statement": "CONTINUE", "throw_statement": "THROW",
          "raise_statement": "THROW"}
# fmt: on

STREAM_ENDS = {"collect", "toList", "toArray"}
# Values cheap enough to repeat in a loop's test and body; anything else is stored first.
HEAVY = {"CALL", "COLL", "LOOP", "REDUCE", "IN", "SORT", "REVERSE", "IF", "FUNC", "ASSIGN"}
MAX_STEPS = 1_500_000  # work limit, so hostile nesting cannot hang the analysis



def text(node):
    return node.text.decode("utf8", "replace") if node is not None else ""


def kids(node):
    return [c for c in node.named_children if "comment" not in c.type] if node is not None else []


def make(kind, origin, children=(), label="", pinned=False):
    """Build an IR node located at the syntax node `origin`."""
    start, (end, column) = origin.start_point[0], origin.end_point
    if column == 0 and end > start:  # a node ending with a newline stops on the line before
        end -= 1
    return Node(
        kind, list(children), label, origin.start_byte, origin.end_byte, start + 1, end + 1, pinned
    )


def literal(origin, value=""):
    return make("LIT", origin, label=value)


def variable(origin, name):
    """A variable. An empty name means "unknown", which dead-code removal never touches."""
    return make("VAR", origin, label=name)


def first_field(node, *names):
    for name in names:
        found = node.child_by_field_name(name)
        if found is not None:
            return found
    return None


def innermost_name(node):
    """The declared name inside nested C declarators or parameter patterns."""
    while node is not None:
        if node.type in ("identifier", "field_identifier"):
            return text(node)
        inner = first_field(node, "declarator", "name", "left")
        node = inner if inner is not None else next(iter(kids(node)), None)
    return ""


def defined_functions(root):
    """Names of the functions a program defines itself."""
    names, stack = set(), [root]
    while stack:
        node = stack.pop()
        stack.extend(node.named_children)
        if node.type in FUNCTIONS:
            found = text(node.child_by_field_name("name")) or innermost_name(
                find_declarator(node.child_by_field_name("declarator"), "function_declarator"))
            names.add(found.split("::")[-1])
        elif node.type == "variable_declarator":
            value = node.child_by_field_name("value")
            if value is not None and value.type in FUNCTIONS:
                names.add(text(node.child_by_field_name("name")))
    return frozenset(names - {"", "main"})


def substitute(nodes, name, value):
    """Replace every variable called `name` by (copies of) the single node in `value`."""
    if len(value) != 1 or (value[0].kind == "VAR" and value[0].text == name):
        return nodes
    holder = Node("HOLDER", list(nodes))
    stack = [holder]
    while stack:
        node = stack.pop()
        for i, child in enumerate(node.children):
            if child.kind == "VAR" and child.text == name:
                node.children[i] = value[0].copy()
            else:
                stack.append(child)
    return holder.children


def find_declarator(node, *types):
    """Follow a C declarator chain until a node of one of `types`."""
    while node is not None and node.type not in types:
        inner = node.child_by_field_name("declarator")
        if inner is None:
            inner = next((c for c in kids(node) if c.type.endswith("declarator")), None)
        node = inner
    return node


class Lowerer:
    def __init__(self, language, thorough=False):
        self.language = language
        # sum/max/min -> loops: catches loop<->builtin disguises, but also makes honest
        # built-in users look like hand-written loops, so it is opt-in.
        self.thorough = thorough
        self.steps = 0
        self.own = frozenset()  # functions this program defines; they hide library names
        self.function_depth = 0

    def program(self, root):
        self.own = defined_functions(root)
        nodes = self.children(root)
        holder = make("PROGRAM", root, nodes)
        hoist_reductions(holder)
        nodes = holder.children
        # Functions first: where a language puts its entry point is not evidence.
        nodes.sort(key=lambda n: n.kind != "FUNC")
        return make("PROGRAM", root, nodes)

    # ---- dispatch ------------------------------------------------------------------

    def charge(self, amount=1):
        self.steps += amount
        if self.steps > MAX_STEPS:
            raise SourceError("Code is too complex to analyse")

    def copies(self, nodes):
        self.charge(sum(1 for n in nodes for _ in n.walk()))
        return [n.copy() for n in nodes]

    def lower(self, node):
        self.charge()
        if node is None or node.type in DROPPED:
            return []
        kind = node.type
        if kind in NAMES:
            return [variable(node, text(node).split("::")[-1])]
        if kind in LITERALS:
            return [literal(node, text(node))]
        if kind in STRINGS:
            return self.string(node)
        if kind in COLLECTIONS:
            return [make("COLL", node, self.children(node))]
        if kind in INDEXES:
            return [make("INDEX", node, self.children(node))]
        if kind in FIELDS:
            return self.field(node)
        if kind in FUNCTIONS:
            return self.function(node)
        if kind in COMPREHENSIONS:
            return self.comprehension(node)
        if kind in SIMPLE:
            return [make(SIMPLE[kind], node, self.children(node))]
        return getattr(self, "_" + kind, self.children)(node)

    def lower_all(self, nodes):
        return [out for node in nodes for out in self.lower(node)]

    def children(self, node):
        return self.lower_all(kids(node))

    def get(self, node, name):
        return self.lower(node.child_by_field_name(name))

    def block(self, origin, *parts):
        """A BLOCK, whether the source used braces, indentation or neither."""
        return make("BLOCK", origin, [n for part in parts for n in part])

    def _class_declaration(self, node):
        return self.get(node, "body")

    _class_definition = _class_specifier = _struct_specifier = _class_declaration
    _interface_declaration = _class = _class_declaration

    # ---- functions -----------------------------------------------------------------

    def function(self, node):
        body = node.child_by_field_name("body")
        if body is None:
            return []
        declarator = find_declarator(
            node.child_by_field_name("declarator"),
            "function_declarator",
            "abstract_function_declarator",
        )
        owner = declarator if declarator is not None else node
        name = text(node.child_by_field_name("name")) or innermost_name(declarator)

        self.function_depth += 1
        statements = self.lower(body)
        self.function_depth -= 1
        if name == "main" and self.function_depth == 0:
            if statements and statements[-1].kind == "RETURN":
                statements.pop()
            return statements
        if body.type not in BODIES:  # x => x + 1
            statements = [make("RETURN", body, statements)]
        params = self.params(first_field(owner, "parameters", "parameter"))
        return [make("FUNC", node, [*params, self.block(body, statements)], name)]

    def params(self, holder):
        nodes = [holder] if holder is not None and holder.type == "identifier" else kids(holder)
        out = []
        for p in nodes:
            name = innermost_name(p)
            untyped_name = p.type == "parameter_declaration" and not p.child_by_field_name(
                "declarator"
            )  # C's f(void)
            if name not in ("self", "cls") and not untyped_name:
                out.append(make("PARAM", p, label=name))
        return out

    # ---- declarations and assignments ----------------------------------------------

    def _declaration(self, node):
        """C and C++. Declarations without a value vanish: Python has no equivalent."""
        out = []
        templated = "<" in text(node.child_by_field_name("type"))  # vector<int>
        for d in node.children_by_field_name("declarator"):
            value = d.child_by_field_name("value") if d.type == "init_declarator" else None
            prototype = find_declarator(d, "function_declarator")
            array = find_declarator(d, "array_declarator")
            target = variable(d, innermost_name(d))
            if value is not None:
                if value.type in ("argument_list", "initializer_list"):
                    right = self.children(value)
                    if templated or array is not None:
                        right = [make("COLL", value, right)]
                else:
                    right = self.lower(value)
                made = self.assign(node, target, right)
                if find_declarator(d, "reference_declarator") is not None:
                    made[0].text = "ref"
                out += made
            elif prototype is not None:
                if self.function_depth:  # `vector<int> a(n);` parses like a prototype
                    args = kids(prototype.child_by_field_name("parameters"))
                    sizes = [variable(a, text(a)) for a in args]
                    out += self.assign(node, target, [make("COLL", d, sizes)])
            elif array is not None or templated:
                out += self.assign(node, target, [make("COLL", d)])
        return out

    def _field_declaration(self, node):
        return self.lower_all(c for c in kids(node) if c.type == "variable_declarator")

    _local_variable_declaration = _field_declaration
    _lexical_declaration = _variable_declaration = _field_declaration

    def _variable_declarator(self, node):
        name, value = node.child_by_field_name("name"), node.child_by_field_name("value")
        if name is None or value is None:
            return []
        if value.type == "object_creation_expression" and self.created_type(value) in READERS:
            return []
        return self.assign_syntax(node, name, value)

    def assign(self, origin, target, right):
        if len(right) == 1 and right[0].kind == "FUNC":  # const f = () => ...
            right[0].text = right[0].text or target.text
            return right
        return [make("ASSIGN", origin, [target, *right])]

    def target(self, left):
        found = self.lower(left) or [variable(left, "")]
        return found[0] if len(found) == 1 else make("COLL", left, found)

    def assign_syntax(self, origin, left, right):
        patterns = ("pattern_list", "tuple_pattern", "list_pattern", "array_pattern")
        values = ("expression_list", "tuple", "array", "list")
        if left.type in patterns and right.type in values:
            ls, rs = kids(left), kids(right)
            if len(ls) == len(rs):
                return self.assign_together(origin, ls, rs)
        return self.assign(origin, self.target(left), self.lower(right))

    def assign_together(self, origin, lefts, rights):
        """`a, b = b, a % b` written out as t = a % b; a = b; b = t.

        A value that reads an earlier target must be computed before that target changes.
        """
        before, after = [], []
        for j, (left, right) in enumerate(zip(lefts, rights)):
            value = text(right)
            if any(re.search(rf"(?<!\w){re.escape(text(x))}(?!\w)", value) for x in lefts[:j]):
                temp = f"$t{origin.start_byte}.{j}"
                before.append(make("ASSIGN", origin, [variable(origin, temp), *self.lower(right)]))
                after.append(make("ASSIGN", origin, [self.target(left), variable(origin, temp)]))
            else:
                after += self.assign_syntax(origin, left, right)
        return before + after

    def swap(self, origin, a, b):
        """`a, b = b, a` written out as t = a; a = b; b = t."""
        temp = f"$t{origin.start_byte}"
        return [
            make("ASSIGN", origin, [variable(origin, temp), *self.lower(a)]),
            make("ASSIGN", origin, [self.target(a), *self.lower(b)]),
            make("ASSIGN", origin, [self.target(b), variable(origin, temp)]),
        ]

    def _assignment(self, node):
        left, right = node.child_by_field_name("left"), node.child_by_field_name("right")
        if left is None or right is None:
            return []
        operator = text(node.child_by_field_name("operator"))
        if len(operator) > 1 and operator.endswith("="):
            return self.augmented(node, left, operator[:-1], self.lower(right))
        return self.assign_syntax(node, left, right)

    _assignment_expression = _augmented_assignment = _assignment
    _augmented_assignment_expression = _assignment

    def augmented(self, origin, left, operator, right):
        """x += y written out as x = x + y."""
        found = self.lower(left) or [variable(left, "")]
        target = found[0] if len(found) == 1 else make("COLL", left, found)
        value = make(BINARY.get(operator, "BIT"), origin, [*self.copies(found), *right])
        return [make("ASSIGN", origin, [target, value])]

    def _update_expression(self, node):
        operands = kids(node)
        if not operands:
            return []
        operator = "+" if any(c.type == "++" for c in node.children) else "-"
        return self.augmented(node, operands[0], operator, [literal(node, "1")])

    # ---- input and output ----------------------------------------------------------

    def _expression_statement(self, node):
        inner = kids(node)
        if len(inner) == 1:
            if inner[0].type in STRINGS:
                return []  # docstring or "use strict"
            stream = self.stream(inner[0])
            if stream is not None:
                return stream
        return self.children(node)

    def stream(self, origin):
        """C++ `cout << a << b` and `cin >> a >> b`; None for anything else."""
        node, operands = origin, []
        operator = text(origin.child_by_field_name("operator"))
        if operator not in ("<<", ">>"):
            return None
        while (
            node is not None
            and node.type == "binary_expression"
            and text(node.child_by_field_name("operator")) == operator
        ):
            operands.insert(0, node.child_by_field_name("right"))
            node = node.child_by_field_name("left")
        head = text(node).split("::")[-1]
        operands = [o for o in operands if o is not None]
        if operator == "<<" and head in ("cout", "cerr"):
            return [self.output(origin, operands)]
        if operator == ">>" and head == "cin":
            return self.read_into(operands)
        return None

    def read_into(self, targets):
        return [make("ASSIGN", t, [self.target(t), make("IN", t)]) for t in targets]

    def output(self, origin, operands):
        """An OUT node holding only the computed values, never the message text."""
        values = []
        for operand in operands:
            if text(operand).split("::")[-1] == "endl":
                continue
            values += message_values(self.lower(operand))
        return make("OUT", origin, values)

    def string(self, node):
        values, stack = [], [node]
        while stack:
            part = stack.pop()
            if part.type in ("interpolation", "template_substitution"):
                values += self.lower(next(iter(kids(part)), None))
            else:
                stack.extend(reversed(kids(part)))
        lit = literal(node, STRING)
        return [make("ADD", node, [lit, *values])] if values else [lit]

    # ---- expressions ---------------------------------------------------------------

    def _binary_expression(self, node):
        left, right = node.child_by_field_name("left"), node.child_by_field_name("right")
        kind = BINARY.get(text(node.child_by_field_name("operator")), "BIT")
        if kind == "MUL" and left is not None and left.type == "list":  # [0] * n
            return [make("COLL", node, self.lower(right))]
        return [make(kind, node, self.lower(left) + self.lower(right))]

    _binary_operator = _boolean_operator = _binary_expression

    def _comparison_operator(self, node):
        """Python, including chains: a < b < c."""
        operands = kids(node)
        operators = [text(o) for o in node.children_by_field_name("operators")]
        parts = [
            make(BINARY.get(op, "CMP"), node, self.lower(a) + self.lower(b))
            for a, op, b in zip(operands, operators, operands[1:])
        ]
        return parts if len(parts) == 1 else [make("LOGIC", node, parts)]

    def _unary_expression(self, node):
        operator = text(node.child_by_field_name("operator")) or "not"
        inner = self.children(node)
        if operator in ("!", "not"):
            return [make("NOT", node, inner)]
        if operator == "~":
            return [make("BIT", node, inner)]
        if operator == "-":
            if len(inner) == 1 and inner[0].kind == "LIT":
                return [literal(node, text(node))]
            return [make("SUB", node, inner)]
        return inner

    _not_operator = _unary_operator = _unary_expression

    def _pointer_expression(self, node):
        inner = self.children(node)  # *p is p[0]; &x is just x
        if len(inner) == 1 and inner[0].kind == "REDUCE":
            return inner  # *max_element(...) is the maximum itself
        return [make("INDEX", node, inner)] if text(node).startswith("*") else inner

    def _cast_expression(self, node):
        return self.get(node, "value")

    def _keyword_argument(self, node):
        return self.get(node, "value")

    def field(self, node):
        parts = kids(node)
        if len(parts) < 2:
            return self.children(node)
        owner, name = text(parts[0]), text(parts[-1])
        if name in LENGTH:
            return [make("LEN", node, self.lower(parts[0]))]
        if owner in ("self", "this"):
            return [variable(node, "")]
        if owner in NAMESPACES or (parts[0].type == "identifier" and owner[:1].isupper()):
            return [literal(node, name)]  # Integer.MAX_VALUE, math.pi
        return [make("FIELD", node, self.lower(parts[0]), name)]

    def _conditional_expression(self, node):
        if node.child_by_field_name("condition") is not None:
            condition, then, other = (
                node.child_by_field_name(f) for f in ("condition", "consequence", "alternative")
            )
        elif len(kids(node)) == 3:  # Python: A if C else B
            then, condition, other = kids(node)
        else:
            return self.children(node)
        branches = [self.block(b, self.lower(b)) for b in (then, other) if b is not None]
        return [make("IF", node, self.condition(condition) + branches)]

    _ternary_expression = _conditional_expression

    def _array_creation_expression(self, node):
        size = [n for d in kids(node) if d.type == "dimensions_expr" for n in self.children(d)]
        return [make("COLL", node, size + self.children(node.child_by_field_name("value")))]

    def created_type(self, node):
        return text(first_field(node, "type", "constructor"))

    def _object_creation_expression(self, node):
        kind = "COLL" if COLLECTION.search(self.created_type(node)) else "CALL"
        return [make(kind, node, self.children(node.child_by_field_name("arguments")))]

    _new_expression = _object_creation_expression

    # ---- calls ---------------------------------------------------------------------

    def _method_invocation(self, node):  # Java
        return self.call(
            node, node.child_by_field_name("object"), text(node.child_by_field_name("name"))
        )

    def _call(self, node):
        function = node.child_by_field_name("function")
        if function is None:
            return self.children(node)
        if function.type in FIELDS and len(kids(function)) >= 2:
            return self.call(node, kids(function)[0], text(kids(function)[-1]))
        if function.type in ("identifier", "qualified_identifier", "template_function"):
            return self.call(node, None, text(function).split("<")[0].split("::")[-1])
        return self.call(node, function, "")

    _call_expression = _call

    def call(self, node, receiver, name):
        holder = node.child_by_field_name("arguments")
        if holder is not None and holder.type in ("generator_expression", "template_string"):
            args = [holder]
        else:
            args = kids(holder)
        owner = text(receiver)
        if name in self.own and owner in ("", "this", "self"):  # not the library's `print`
            return [make("CALL", node, self.lower_all(args), name)]

        if name in OUTPUT or (owner == "console" and name in ("log", "error")):
            return [self.output(node, args[1:] if name == "printf" else args)]
        if name == "scanf":
            return self.read_into(args[1:])
        if name in INPUT and (not args if receiver is not None else name != "next"):
            return [make("IN", node)]
        if name in ("main", "close") and not args:
            return []
        if name == "swap" and self.language == "cpp" and len(args) == 2:
            return self.swap(node, *args)

        idiom = self.idiom(node, receiver, name, args)
        if idiom is not None:
            return idiom

        hidden = owner in NAMESPACES or re.fullmatch(r"[A-Z]\w*", owner)  # Math.max(...)
        target = [] if hidden else self.lower(receiver)
        if name in LENGTH and len(target) + len(args) == 1:
            return [make("LEN", node, target + self.lower_all(args))]
        if name in CAST and len(target) + len(args) == 1:
            return target + self.lower_all(args)
        if receiver is None and not args and name in ("list", "dict", "set"):
            return [make("COLL", node)]
        values = target + self.lower_all(args)
        if name in APPEND and target and args:
            return [make("APPEND", node, values)]
        if name == "pow":
            return [make("POW", node, values)]
        return [make("CALL", node, values, name if receiver is None or hidden else "")]

    # ---- library idioms ------------------------------------------------------------

    def idiom(self, node, receiver, name, args):
        """Library calls that mean the same as a loop or another language's call."""
        owner = text(receiver)
        hidden = receiver is None or owner in NAMESPACES or re.fullmatch(r"[A-Z]\w*", owner)
        plain = [a for a in args if a.type != "keyword_argument"]
        keyword = len(plain) != len(args)
        reducing = self.thorough

        chained = self.functional(node, receiver, name, args)
        if chained is not None:
            return chained

        # sum(xs), max(xs), min(xs) with one iterable (Python)
        if reducing and receiver is None and name in REDUCERS and len(args) == 1 and not keyword:
            if args[0].type in COMPREHENSIONS:
                return [self.reduce(node, name, generator=args[0])]
            return [self.reduce(node, name, iterable=args[0])]
        # Java streams: Arrays.stream(a).sum(), list.stream().mapToInt(...).max()
        if reducing and name in REDUCERS and not args and receiver is not None:
            source = self.stream_source(receiver)
            if source is not None:
                return [self.reduce(node, name, iterable=source)]
        # C++ <numeric>/<algorithm>: accumulate(b, e, 0), max_element(b, e)
        if reducing and receiver is None and name == "accumulate" and len(args) >= 3:
            return [self.reduce(node, "sum", iterable=self.cpp_range(args[0]))]
        if reducing and receiver is None and name in ("max_element", "min_element") and len(args) >= 2:
            return [self.reduce(node, name[:3], iterable=self.cpp_range(args[0]))]

        if name in ("sort", "sorted", "reverse", "reversed"):
            kind = "SORT" if name.startswith("sort") else "REVERSE"
            if not hidden and receiver is not None:
                return [make(kind, node, self.lower(receiver))]
            if plain:
                return [make(kind, node, self.lower(self.cpp_range(plain[0])))]
        membership = name in MEMBERSHIP or (name == "count" and self.language == "cpp")
        wanted = (name in ("get", "at") and len(args) == 1) or (
            name in ("put", "set") and len(args) == 2) or (membership and len(args) == 1)
        if hidden or not wanted:
            return None  # decided before lowering the receiver: chains stay linear
        target = self.lower(receiver)
        if name in ("get", "at") and len(args) == 1:
            return [make("INDEX", node, [*target, *self.lower(args[0])])]
        if name in ("put", "set") and len(args) == 2:
            index = make("INDEX", node, [*target, *self.lower(args[0])])
            return [make("ASSIGN", node, [index, *self.lower(args[1])])]
        return [make("CONTAINS", node, [*self.lower(args[0]), *target])]

    def functional(self, node, receiver, name, args):
        """map/filter/forEach with a small callback, written out as the loop they run."""
        if name == "forEach" and receiver is not None and len(args) == 1:
            callback = self.callback(args[0], any_body=True)
            if callback is None:
                return None
            source, stages = self.chain(receiver)
            param, body = callback
            lowered = self.lower(body)
            return self.run_stages(node, source, stages, param,
                                   lambda value: substitute(lowered, param, value))
        if not (name in ("map", "filter") or name in STREAM_STEPS or name in STREAM_ENDS):
            return None
        source, stages = self.chain(node)
        if not stages:
            return None
        acc = f"$r{node.start_byte}"
        loops = self.run_stages(node, source, stages, None, lambda value: [
            make("APPEND", node, [variable(node, acc), *value])])  # fmt: skip
        start = make("ASSIGN", node, [variable(node, acc), make("COLL", node)])
        return [make("REDUCE", node, [start, *loops], acc)]

    def callback(self, node, any_body=False):
        """(parameter name, body) of a one-parameter lambda; None for anything else."""
        if node.type not in FUNCTIONS:
            return None
        holder, body = first_field(node, "parameters", "parameter"), node.child_by_field_name("body")
        if holder is None or body is None:
            return None
        params = [holder] if holder.type == "identifier" else kids(holder)
        if len(params) != 1 or not innermost_name(params[0]):
            return None
        if body.type in BODIES and not any_body:
            inside = kids(body)
            if len(inside) != 1 or inside[0].type != "return_statement" or not kids(inside[0]):
                return None
            body = kids(inside[0])[0]
        return innermost_name(params[0]), body

    def chain(self, node):
        """(source, [(step, parameter, expression)]) of xs.filter(f).map(g) in any language."""
        stages = []
        while node is not None and node.type in ("call", "call_expression", "method_invocation"):
            args = kids(node.child_by_field_name("arguments"))
            if node.type == "method_invocation":
                owner, name = node.child_by_field_name("object"), text(
                    node.child_by_field_name("name"))  # fmt: skip
            else:
                function = node.child_by_field_name("function")
                inner = kids(function)
                if function is not None and function.type in FIELDS and len(inner) >= 2:
                    owner, name = inner[0], text(inner[-1])
                else:
                    owner, name = None, text(function)
            if owner is None and name in ("map", "filter") and len(args) == 2:  # Python
                found, following = self.callback(args[0]), args[1]
            elif owner is None and name == "list" and len(args) == 1:
                node = args[0]
                continue
            elif owner is not None and name in ("map", "filter", *STREAM_STEPS) and len(args) == 1:
                found, following = self.callback(args[0]), owner
            elif owner is not None and name == "stream":
                return (args[0] if args else owner), stages
            elif owner is not None and (name == "boxed" or name in STREAM_ENDS):
                node = owner
                continue
            else:
                break
            if found is None:
                break
            stages.insert(0, ("filter" if name == "filter" else "map", *found))
            node = following
        return node, stages

    def run_stages(self, node, source, stages, last_param, finish):
        first = stages[0][1] if stages else last_param

        def nest(i, value):
            if i == len(stages):
                return finish(value)
            step, param, expression = stages[i]
            result = substitute(self.lower(expression), param, value)
            if step == "filter":
                test = result if len(result) == 1 else [make("LOGIC", node, result)]
                return [make("IF", node, [*test, self.block(node, nest(i + 1, value))])]
            return nest(i + 1, result)

        body = nest(0, [variable(node, first)])
        return self.iterate(node, None, source, node, body, target_ir=variable(node, first))

    def stream_source(self, node):
        """The collection a Java stream chain reads, or None if this is not a stream."""
        while node is not None and node.type == "method_invocation":
            name = text(node.child_by_field_name("name"))
            arguments = kids(node.child_by_field_name("arguments"))
            if name in STREAM_STEPS:
                node = node.child_by_field_name("object")
            elif name in ("stream", "of"):
                return arguments[0] if arguments else node.child_by_field_name("object")
            else:
                return None
        return None

    def cpp_range(self, node):
        """`a.begin()` -> a; anything else (a, a + n) stays as it is."""
        if node.type == "call_expression":
            function = node.child_by_field_name("function")
            if function is not None and function.type == "field_expression":
                parts = kids(function)
                if len(parts) >= 2 and text(parts[-1]) in ("begin", "cbegin"):
                    return parts[0]
        if node.type == "binary_expression":  # a, a + n
            left = node.child_by_field_name("left")
            return left if left is not None else node
        return node

    def reduce(self, node, kind, iterable=None, generator=None):
        """sum/max/min written out as the loop a student would write.

        Returns a REDUCE node: its children are the statements, and `hoist_reductions`
        later moves them in front of the statement that uses the result.
        """
        acc = f"$acc{node.start_byte}"

        def accumulator():
            return variable(node, acc)

        def step(element):
            if kind == "sum":
                return [make("ASSIGN", node, [accumulator(),
                                              make("ADD", node, [accumulator(), element])])]
            update = make("ASSIGN", node, [accumulator(), element])
            test = make("CMP", node, [element.copy(), accumulator()])
            return [make("IF", node, [test, self.block(node, [update])])]  # fmt: skip

        if generator is not None:
            body = generator.child_by_field_name("body")
            lowered = self.lower(body)
            element = lowered[0] if len(lowered) == 1 else make("COLL", node, lowered)
            start = [literal(node, "0")]
            loops = self.comprehension_loops(generator, step(element))
        else:
            element_name = f"$e{node.start_byte}"
            start = ([literal(node, "0")] if kind == "sum" else
                     [make("INDEX", node, [*self.lower(iterable), literal(node, "0")])])
            loops = self.iterate(node, None, iterable, node,
                                 step(variable(node, element_name)),
                                 target_ir=variable(node, element_name))  # fmt: skip
        return make("REDUCE", node, [make("ASSIGN", node, [accumulator(), *start]), *loops], acc)

    # ---- branches ------------------------------------------------------------------

    def condition(self, node):
        found = self.lower(node)
        return found if len(found) == 1 else [make("LOGIC", node, found)]

    def _if_statement(self, node):
        condition = node.child_by_field_name("condition")
        if "__name__" in text(condition):
            return self.get(node, "consequence")
        return self.branch(node, node.children_by_field_name("alternative"))

    def branch(self, node, alternatives):
        condition = node.child_by_field_name("condition")
        then = node.child_by_field_name("consequence")
        if condition is None or then is None:
            return self.children(node)
        parts = [*self.condition(condition), self.block(then, self.lower(then))]
        if alternatives:
            first, *rest = alternatives
            if first.type == "elif_clause":
                parts.append(self.block(first, self.branch(first, rest)))
            else:
                parts.append(self.block(first, self.lower(first)))
        return [make("IF", node, parts)]

    def _switch_statement(self, node):
        """A switch written out as an if / else-if chain."""
        subject = first_field(node, "condition", "value")
        if subject is None:
            return self.children(node)
        cases, pending = [], []
        for case in kids(node.child_by_field_name("body")):
            labels, statements = self.case_parts(case)
            pending += labels
            lowered = self.lower_all(statements)
            if not lowered:
                continue  # `case 1: case 2:` share the next body
            falls = case.type != "switch_rule" and lowered[-1].kind not in (
                "BREAK", "RETURN", "CONTINUE", "THROW", "GOTO")  # fmt: skip
            if lowered[-1].kind == "BREAK":
                lowered.pop()
            cases.append((case, pending, lowered, falls))
            pending = []
        for i in range(len(cases) - 2, -1, -1):  # no `break`: the next case runs as well
            case, labels, statements, falls = cases[i]
            if falls:
                cases[i] = (case, labels, statements + self.copies(cases[i + 1][2]), falls)

        chain = []
        for case, labels, statements, _ in reversed(cases):
            if not labels:
                chain = statements  # default
                continue
            tests = [make("EQ", case, self.lower(subject) + self.lower(v)) for v in labels]
            test = tests if len(tests) == 1 else [make("LOGIC", case, tests)]
            other = [self.block(case, chain)] if chain else []
            chain = [make("IF", case, [*test, self.block(case, statements), *other])]
        return chain

    _switch_expression = _switch_statement

    def case_parts(self, case):
        """Split a case into (label nodes, statement nodes)."""
        parts = kids(case)
        if case.type in ("switch_block_statement_group", "switch_rule"):  # Java
            labels = [v for p in parts if p.type == "switch_label" for v in kids(p)]
            return labels, [p for p in parts if p.type != "switch_label"]
        value = case.child_by_field_name("value")
        if value is None:
            return [], parts
        return [value], [p for p in parts if p != value]

    def _try_statement(self, node):
        out, body = [], node.child_by_field_name("body")
        for part in kids(node):
            if part.type in ("catch_clause", "except_clause"):
                inner = part.child_by_field_name("body")
                if inner is None:
                    inner = next((c for c in kids(part) if c.type == "block"), None)
                out.append(make("CATCH", part, [self.block(part, self.lower(inner))]))
            elif part == body:
                out.append(make("TRY", part, [self.block(part, self.lower(part))]))
            else:
                out += self.lower(part)
        return out

    _try_with_resources_statement = _try_statement

    def _labeled_statement(self, node):
        return [make("LABEL", node), *self.lower_all(kids(node)[1:])]

    def _goto_statement(self, node):
        return [make("GOTO", node)]

    # ---- loops ---------------------------------------------------------------------

    def loop(self, origin, test, body_origin, body, update=(), label=""):
        for node in update:
            node.pinned = True
        test = test or [literal(origin, "true")]
        return make("LOOP", origin, [*test, self.block(body_origin, body, update)], label)

    def _while_statement(self, node, label=""):
        condition, body = node.child_by_field_name("condition"), node.child_by_field_name("body")
        if condition is None or body is None:
            return self.children(node)
        loop = self.loop(node, self.condition(condition), body, self.lower(body), label=label)
        return [loop, *self.get(node, "alternative")]

    def _do_statement(self, node):
        return self._while_statement(node, label="do")

    def _for_statement(self, node):
        body = node.child_by_field_name("body")
        if body is None:
            return self.children(node)
        if self.language == "python":
            return self._enhanced_for_statement(node) + self.get(node, "alternative")
        start = node.children_by_field_name("initializer") + node.children_by_field_name("init")
        step = node.children_by_field_name("update") + node.children_by_field_name("increment")
        test = self.get(node, "condition")
        update = self.lower_all(step)
        return [*self.lower_all(start), self.loop(node, test, body, self.lower(body), update)]

    def _enhanced_for_statement(self, node):
        left = first_field(node, "name", "declarator", "left")
        right = first_field(node, "value", "right")
        body = node.child_by_field_name("body")
        if left is None or right is None or body is None:
            return self.children(node)
        return self.iterate(node, left, right, body, self.lower(body))

    _for_range_loop = _for_in_statement = _enhanced_for_statement

    def iterate(self, origin, left, right, body_origin, body, target_ir=None):
        """Any "for each" loop, written out as a counting loop.

        `left` is the loop variable's syntax node, or None with `target_ir` given instead.
        """
        name = text(right.child_by_field_name("function")) if right.type == "call" else ""
        args = kids(right.child_by_field_name("arguments")) if name else []
        if left is not None and name == "range" and 1 <= len(args) <= 3:
            return self.count(origin, left, right, args, body_origin, body)
        if left is not None and name == "enumerate" and args and len(kids(left)) == 2:
            left, right = kids(left)[1], args[0]

        def index():
            return variable(right, f"$i{origin.start_byte}")

        found, before = self.lower(right), []
        small = len(found) == 1 and sum(1 for _ in found[0].walk()) <= 8
        if not small or any(n.kind in HEAVY for n in found[0].walk()):
            held = f"$c{origin.start_byte}.{right.start_byte}"
            before = [make("ASSIGN", right, [variable(right, held), *found])]
            found = [variable(right, held)]

        element = make(
            "ASSIGN",
            left if left is not None else right,
            [target_ir if left is None else self.target(left),
             make("INDEX", right, [*self.copies(found), index()])],
            label="ref",  # in C++ this may alias the element, so later writes matter
        )
        bump = make(
            "ASSIGN", right, [index(), make("ADD", right, [index(), literal(right, "1")])]
        )
        test = make("CMP", right, [index(), make("LEN", right, found)])
        return [
            *before,
            make("ASSIGN", right, [index(), literal(right, "0")]),
            self.loop(origin, [test], body_origin, [element, *body], [bump]),
        ]

    def count(self, origin, left, right, args, body_origin, body):
        """Python's `for i in range(...)`."""
        start = self.lower(args[0]) if len(args) > 1 else [literal(right, "0")]
        stop = self.lower(args[1] if len(args) > 1 else args[0])
        step = self.lower(args[2]) if len(args) == 3 else [literal(right, "1")]
        down = len(args) == 3 and text(args[2]).startswith("-")

        def counter():
            found = self.target(left)
            found.start_byte, found.end_byte = right.start_byte, right.end_byte
            return found

        change = make("SUB" if down else "ADD", right, [counter(), *step])
        return [
            make("ASSIGN", right, [counter(), *start]),
            self.loop(
                origin,
                [make("CMP", right, [counter(), *stop])],
                body_origin,
                body,
                [make("ASSIGN", right, [counter(), change])],
            ),
        ]

    def comprehension(self, node):
        body = node.child_by_field_name("body")
        if body is None:
            return self.children(node)
        acc = f"$r{node.start_byte}"
        inner = [make("APPEND", body, [variable(node, acc), *self.lower(body)])]
        start = make("ASSIGN", node, [variable(node, acc), make("COLL", node)])
        return [make("REDUCE", node, [start, *self.comprehension_loops(node, inner)], acc)]

    def comprehension_loops(self, node, inner):
        """The loops (and filters) of a comprehension, wrapped around `inner`."""
        body = node.child_by_field_name("body") or node
        for clause in reversed(kids(node)):
            if clause.type == "if_clause":
                test = make("IF", clause, [*self.children(clause), self.block(body, inner)])
                inner = [test]
            elif clause.type == "for_in_clause":
                left = clause.child_by_field_name("left")
                right = clause.child_by_field_name("right")
                if left is not None and right is not None:
                    inner = self.iterate(clause, left, right, body, inner)
        return inner


def hoist_reductions(root):
    """Move each REDUCE's statements in front of the statement that uses its result.

    `s = sum(xs)` becomes `s = 0; for x in xs: s += x` exactly, like a hand-written loop.
    """
    for holder in list(root.walk()):
        if holder.kind not in ("PROGRAM", "BLOCK"):
            continue
        statements = []
        for statement in holder.children:
            statements += _hoist(statement)
        holder.children = statements


def _hoist(statement):
    found = _find_reduce(statement)
    if found is None:
        return [statement]
    parent, index, reduce = found
    target = statement.children[0] if statement.kind == "ASSIGN" else None
    if parent is statement and index == 1 and target is not None and target.kind == "VAR":
        for node in reduce.walk():  # write straight into the assigned variable
            if node.kind == "VAR" and node.text == reduce.text:
                node.text = target.text
        return [s for child in reduce.children for s in _hoist(child)]
    parent.children[index] = Node("VAR", [], reduce.text, reduce.start_byte, reduce.end_byte,
                                  reduce.start_line, reduce.end_line)  # fmt: skip
    return [s for child in [*reduce.children, statement] for s in _hoist(child)]


def _find_reduce(node):
    """(parent, index, REDUCE) for the first REDUCE outside nested blocks, or None."""
    stack = [node]
    while stack:
        current = stack.pop()
        for i, child in enumerate(current.children):
            if child.kind == "REDUCE":
                return current, i, child
            if child.kind not in ("BLOCK", "FUNC"):
                stack.append(child)
    return None

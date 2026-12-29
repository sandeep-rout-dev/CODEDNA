"""Newer languages, rewritten into syntax the engine already understands.

`lowering.py` knows the syntax trees of C, C++, Java, JavaScript and Python. A tree in any
language below is first translated, node by node, into the shapes those languages use: C#'s
`foreach` becomes a `for_in_statement`, Go's `append` a `push`. Everything after that (idioms,
scores, reasons) is shared, and the first five languages never pass through here.

Each rule gets a node whose children are already translated and returns a node, a list of nodes
that take its place, or None to leave it out. Positions always point into the original source.
"""

import re

DIALECTS = ("typescript", "tsx", "csharp", "go", "php", "kotlin")


class Shape:
    """The part of tree-sitter's node interface that the engine uses."""

    __slots__ = ("children", "end_byte", "end_point", "field", "is_named", "start_byte",
                 "start_point", "text", "type", "was")  # fmt: skip
    has_error = False

    def __init__(self, kind, origin, children=(), text=None, named=True):
        self.type = kind
        self.was = getattr(origin, "was", origin.type)  # what it was in its own language
        self.children = list(children)
        self.field, self.is_named = None, named
        self.start_byte, self.end_byte = origin.start_byte, origin.end_byte
        self.start_point, self.end_point = origin.start_point, origin.end_point
        self.text = origin.text if text is None else text.encode()

    @property
    def child_count(self):
        return len(self.children)

    @property
    def named_children(self):
        return [c for c in self.children if c.is_named]

    def child_by_field_name(self, name):
        return next((c for c in self.children if c.field == name), None)

    def children_by_field_name(self, name):
        return [c for c in self.children if c.field == name]

    @property
    def words(self):
        return self.text.decode("utf8", "replace")


class Translated:
    """A translated tree. `original` keeps exact tokens, comments and strings."""

    def __init__(self, root, original):
        self.root_node, self.original = root, original


def translate(tree, language):
    """Bottom up and without recursion, so that deep nesting can't overflow the stack."""
    drop, rename, rules = LANGUAGE[language]
    cursor = tree.walk()
    path = [(cursor.node, None, [])]  # (node, its field, translated children) from the root down
    while True:
        if cursor.goto_first_child():
            path.append((cursor.node, cursor.field_name, []))
            continue
        while True:
            node, field, children = path.pop()
            found = _translated(node, children, drop, rename, rules)
            if not path:
                root = found[0] if len(found) == 1 else Shape("program", node, found)
                return Translated(root, tree)
            _attach(path[-1][2], found, field, node)
            if cursor.goto_next_sibling():
                path.append((cursor.node, cursor.field_name, []))
                break
            cursor.goto_parent()


def _translated(node, children, drop, rename, rules):
    if node.type in drop or "comment" in node.type:
        return []
    shape = Shape(rename.get(node.type, node.type), node, children, named=node.is_named)
    shape.was = node.type
    rule = rules.get(node.type) if node.is_named else None
    if rule is None:
        return [shape]
    found = rule(shape)
    if found is None:
        return []
    return found if isinstance(found, list) else [found]


def _attach(children, found, field, origin):
    if field and len(found) > 1:  # a field holds one node
        found = [Shape("block", origin, found)]
    for shape in found:
        shape.field = field
        children.append(shape)


# ---- building blocks -------------------------------------------------------------------


def new(kind, origin, *parts, text=None, **fields):
    """A node made of other nodes; None is left out. Keyword arguments name their field."""
    children = [p for p in parts if p is not None]
    for name, part in fields.items():
        if part is not None:
            part.field = name
            children.append(part)
    return Shape(kind, origin, children, text)


def name(origin, text):
    return Shape("identifier", origin, (), text)


def number(origin, text="0"):
    return Shape("number", origin, (), text)


def first(t):
    return next(iter(t.named_children), None)


def last(t):
    return t.named_children[-1] if t.named_children else None


def flat(t):
    return t.named_children


def nothing(_):
    return None


def words(t):
    return t.words if t is not None else ""


def operator(t):
    found = t.child_by_field_name("operator")
    if found is None:
        found = next((c for c in t.children if not c.is_named), None)
    return words(found)


def rest(t, *used):
    """The named children that are not in `used`."""
    return [c for c in t.named_children if not any(c is u for u in used)]


def binary(origin, left, sign, right):
    return new("binary_expression", origin, left=left, operator=name(origin, sign), right=right)


def assign(origin, left, right, sign="="):
    return new("assignment_expression", origin, left=left, operator=name(origin, sign), right=right)


def declare(origin, left, value):
    return new("variable_declarator", origin, name=left, value=value) if value is not None else None


def step(origin, target, sign):
    """x++ and x--"""
    return new("update_expression", origin, target, Shape(sign, origin, (), sign, named=False))


def member(origin, owner, called):
    """owner.called"""
    prop = Shape("property_identifier", origin, (), called)
    return new("member_expression", origin, object=owner, property=prop)


def call(origin, function, args):
    if isinstance(function, str):
        function = name(origin, function)
    return new("call_expression", origin, function=function, arguments=new("arguments", origin, *args))


def callee(t):
    """(owner, name) of a member_expression or an identifier."""
    if t is None:
        return None, ""
    if t.type == "member_expression" and len(t.named_children) == 2:
        return t.named_children[0], words(t.named_children[1])
    return None, words(t) if t.type == "identifier" else ""


def array(origin, *elements):
    return new("array", origin, *elements)


def unary(origin, sign, operand):
    if sign in ("++", "--"):
        return step(origin, operand, sign)
    return new("unary_expression", origin, operand, operator=_sign(origin, sign))


def _sign(origin, sign):
    return Shape(sign, origin, (), sign, named=False)


def block(origin, statements):
    return new("block", origin, *statements)


def when(origin, condition, then, other=None):
    return new("if_statement", origin, condition=condition, consequence=then, alternative=other)


def rule(origin, labels, statements):
    """One branch of a switch that never runs on into the next."""
    label = [new("switch_label", origin, *labels)] if labels else []
    return new("switch_rule", origin, *label, *statements)


def switch(origin, subject, branches):
    """`branches` is a list of (origin, labels, statements); no labels means "otherwise"."""
    if subject is not None:
        body = new("switch_block", origin, *(rule(*b) for b in branches))
        return new("switch_expression", origin, value=subject, body=body)
    chain = None
    for at, labels, statements in reversed(branches):
        if labels:
            test = labels[0]
            for label in labels[1:]:
                test = binary(at, test, "||", label)
            chain = when(at, test, block(at, statements), chain)
        else:
            chain = block(at, statements)
    return chain


def count(origin, variable, start, stop, body, sign="<", by=None):
    """A counting loop. `variable` is the loop variable's name."""
    down = sign.startswith(">")
    return new("for_statement", origin,
               initializer=assign(origin, name(origin, variable), start),
               condition=binary(origin, name(origin, variable), sign, stop),
               increment=assign(origin, name(origin, variable), by or number(origin, "1"),
                                "-=" if down else "+="),
               body=body)  # fmt: skip


def each(origin, left, right, body):
    left = left if left is not None else name(origin, "_")
    return new("for_in_statement", origin, left=left, right=right, body=body)


def together(origin, lefts, rights):
    """a, b = b, a"""
    if len(lefts) == len(rights) == 1:
        return assign(origin, lefts[0], rights[0])
    right = rights[0] if len(rights) == 1 else new("expression_list", origin, *rights)
    return assign(origin, new("pattern_list", origin, *lefts), right)


def class_(t):
    body = t.child_by_field_name("body") or next((c for c in flat(t) if c.type.endswith("_body")), None)
    return new("class_declaration", t, body=body) if body is not None else None


def concatenated(t, plain):
    """A string with values in it."""
    parts = [new("template_substitution", c, c) for c in flat(t) if c.type not in plain]
    return new("template_string", t, *parts)


# ---- TypeScript ------------------------------------------------------------------------
# JavaScript with types: without the types, the same tree.

TS_DROP = {
    "type_annotation", "interface_declaration", "type_alias_declaration", "enum_declaration",
    "accessibility_modifier", "override_modifier", "function_signature", "type_parameters",
    "type_arguments", "implements_clause", "abstract_method_signature", "method_signature",
    "index_signature", "asserts_annotation", "type_predicate_annotation", "import_alias",
    "opting_type_annotation", "adding_type_annotation", "omitting_type_annotation",
}  # fmt: skip


def _ts_module(t):
    body = t.child_by_field_name("body")
    return flat(body) if body is not None else None


TS = {
    "as_expression": first, "satisfies_expression": first, "non_null_expression": first,
    "type_assertion": last, "instantiation_expression": first,
    "required_parameter": lambda t: t.child_by_field_name("pattern"),
    "optional_parameter": lambda t: t.child_by_field_name("pattern"),
    "abstract_class_declaration": class_, "internal_module": _ts_module, "module": _ts_module,
    "ambient_declaration": nothing,
}  # fmt: skip
TS_RENAME = {"public_field_definition": "field_definition"}

# ---- C# --------------------------------------------------------------------------------

CS_DROP = {
    "using_directive", "extern_alias_directive", "modifier", "attribute_list", "base_list",
    "type_parameter_list", "type_parameter_constraints_clause", "type_argument_list",
    "enum_declaration", "delegate_declaration", "interpolation_brace", "interpolation_start",
    "interpolation_quote", "explicit_interface_specifier", "implicit_type", "nullable_type",
    "tuple_type", "pointer_type", "ref_type", "catch_declaration", "catch_filter_clause",
    "preproc_region", "preproc_endregion", "preproc_nullable", "preproc_pragma",
}  # fmt: skip
CS_CAST = re.compile(r"Parse|To(U?Int\d+|Double|Single|Decimal|Boolean|String|Char)")
CS_CALLS = {"Where": "filter", "Select": "map", "Count": "size", "Enqueue": "push", "AddLast": "add",
            "Read": "readLine", "ReadKey": "readLine"}  # fmt: skip
CS_BUILTIN = {"int", "long", "double", "float", "decimal", "bool", "char", "byte", "short", "uint",
              "ulong", "string", "object"}  # fmt: skip


def camel(text):
    return text[:1].lower() + text[1:]


def _cs_value(t):
    """The value of a declaration: its last child after an equals sign."""
    named = t.child_by_field_name("name")
    values = [c for c in rest(t, named) if c.type != "bracketed_argument_list"]
    return values[-1] if values else None


def _cs_variables(t):
    kind = words(t.child_by_field_name("type"))
    out = []
    for d in t.named_children:
        if d.type != "variable_declarator":
            continue
        value = d.child_by_field_name("value")
        if value is not None and value.was == "implicit_object_creation_expression":  # List<int> a = new()
            value = _cs_create(value, kind)
        out.append(declare(d, d.child_by_field_name("name"), value))
    return new("lexical_declaration", t, *out)


def _cs_create(t, kind=None):
    made = kind or words(t.child_by_field_name("type"))
    args = t.child_by_field_name("arguments")
    given = t.child_by_field_name("initializer") or next((c for c in flat(t) if c.type == "array"), None)
    if "Dictionary" in made or "Hashtable" in made:
        made = "Map"
    if given is not None and args is None or (given is not None and not flat(args)):
        return array(t, *flat(given))
    return new("object_creation_expression", t, type=Shape("type", t, (), made), arguments=args)


def _cs_array(t):
    kind = t.child_by_field_name("type")
    given = next((c for c in flat(t) if c.type == "array"), None)
    if given is not None:
        return given
    sizes = [n for c in (flat(kind) if kind is not None else ()) if c.was == "array_rank_specifier"
             for n in flat(c)]  # fmt: skip
    return array(t, *sizes)


def _cs_function(t):
    called = t.child_by_field_name("name")
    body = t.child_by_field_name("body")
    if body is None:
        body = next((c for c in flat(t) if c.type == "arrow_expression_clause"), None)
    if body is not None and body.type == "arrow_expression_clause":
        inner = first(body)
        void = words(t.child_by_field_name("returns") or t.child_by_field_name("type")) == "void"
        silent = void or t.was in ("constructor_declaration", "destructor_declaration")
        body = block(body, [new("expression_statement", body, inner)]) if silent else inner
    if words(called) == "Main":
        called = name(called, "main")
    return new("method_declaration", t, name=called, parameters=t.child_by_field_name("parameters"),
               body=body)  # fmt: skip


def _cs_property(t):
    called = t.child_by_field_name("name")
    out = []
    for part in flat(t):
        if part.type == "arrow_expression_clause":
            out.append(new("method_declaration", t, name=called, body=first(part)))
        elif part.type == "accessor_list":
            out += [new("method_declaration", a, name=name(a, words(called)), body=a.child_by_field_name("body"))
                    for a in flat(part) if a.child_by_field_name("body") is not None]  # fmt: skip
    return out


def _cs_parameter(t):
    called = t.child_by_field_name("name")
    return name(t, words(called)) if called is not None else None


def _cs_call(t):
    function = t.child_by_field_name("function")
    args = flat(t.child_by_field_name("arguments") or new("arguments", t))
    owner, called = callee(function)
    if owner is None or words(owner) in ("this", "base"):
        return call(t, function, args)
    if words(owner).split(".")[-1] == "Console" and called in ("Write", "WriteLine"):
        return call(t, "println", args)
    if words(owner).split(".")[-1] == "Console" and called.startswith("Read"):
        return call(t, "readLine", ())
    if CS_CAST.fullmatch(called) and len(args) <= 1:
        return call(t, "parseInt", args) if args else call(t, member(t, owner, "toString"), ())
    return call(t, member(function, owner, CS_CALLS.get(called, camel(called))), args)


def _cs_member(t):
    owner, called = t.child_by_field_name("expression"), t.child_by_field_name("name")
    if owner is None or called is None:
        return t
    if not owner.is_named or words(owner) in ("this", "base"):
        owner = name(owner, "this")
    elif words(owner) in CS_BUILTIN:
        owner = name(owner, words(owner).capitalize())
    text = words(called)
    return member(t, owner, "length" if text in ("Length", "Count") else text)


def _cs_section(t):
    labels = [c for c in flat(t) if c.type in ("switch_label", "case_switch_label")]
    return new("switch_block_statement_group", t, *labels, *rest(t, *labels))


def _cs_pattern(t):
    inner = first(t)
    return new("switch_label", t, inner) if inner is not None else new("switch_label", t, name(t, words(t)))


def _cs_switch(t):
    arms = [c for c in flat(t) if c.type == "switch_expression_arm"]
    subject = next(iter(rest(t, *arms)), None)
    branches = []
    for arm in arms:
        parts = flat(arm)
        labels = [] if parts[0].type == "discard" else flat(parts[0]) or [parts[0]]
        branches.append((arm, labels, parts[-1:]))
    return switch(t, subject, branches)


def _cs_is(t):
    """`x is null` compares; `x is Type` only looks at x."""
    value, pattern = t.child_by_field_name("expression"), t.child_by_field_name("pattern")
    if pattern is not None and pattern.type == "switch_label":
        return binary(t, value, "==", first(pattern))
    return value


def _cs_tuple(t):
    return new("tuple", t, *flat(t))


def _cs_assign(t):
    left, right = t.child_by_field_name("left"), t.child_by_field_name("right")
    if left is not None and left.type == "tuple":
        left.type = "tuple_pattern"
    return assign(t, left, right, operator(t))


def _cs_out(t):
    """`out int x` and `var (a, b)`"""
    called = t.child_by_field_name("name") or last(t)
    if called is not None and called.was == "parenthesized_variable_designation":
        return new("pattern_list", t, *flat(called))
    return called


CS = {
    "namespace_declaration": lambda t: flat(t.child_by_field_name("body") or new("block", t)),
    "file_scoped_namespace_declaration": lambda t: rest(t, t.child_by_field_name("name")),
    "global_statement": flat,
    "class_declaration": class_, "struct_declaration": class_, "record_declaration": class_,
    "interface_declaration": class_,
    "method_declaration": _cs_function, "constructor_declaration": _cs_function,
    "local_function_statement": _cs_function, "operator_declaration": _cs_function,
    "destructor_declaration": _cs_function,
    "property_declaration": _cs_property, "indexer_declaration": nothing,
    "parameter": _cs_parameter, "implicit_parameter": lambda t: name(t, words(t)),
    "variable_declarator": lambda t: new("variable_declarator", t, name=t.child_by_field_name("name"),
                                         value=_cs_value(t)),
    "variable_declaration": _cs_variables,
    "field_declaration": flat, "local_declaration_statement": flat, "event_field_declaration": nothing,
    "object_creation_expression": _cs_create, "array_creation_expression": _cs_array,
    "implicit_array_creation_expression": last,
    "foreach_statement": lambda t: each(t, t.child_by_field_name("left"), t.child_by_field_name("right"),
                                        t.child_by_field_name("body")),
    "switch_section": _cs_section, "constant_pattern": _cs_pattern, "switch_expression": _cs_switch,
    "is_pattern_expression": _cs_is, "is_expression": first, "as_expression": first,
    "prefix_unary_expression": lambda t: unary(t, operator(t), first(t)),
    "postfix_unary_expression": lambda t: first(t) if operator(t) == "!" else unary(t, operator(t), first(t)),
    "assignment_expression": _cs_assign, "tuple_expression": _cs_tuple,
    "argument": last, "declaration_expression": _cs_out,
    "element_access_expression": lambda t: new("subscript_expression", t, t.child_by_field_name("expression"),
                                               *flat(t.child_by_field_name("subscript") or new("block", t))),
    "member_access_expression": _cs_member, "invocation_expression": _cs_call,
    "generic_name": lambda t: name(t, words(first(t))),
    "qualified_name": lambda t: name(t, words(last(t))),
    "interpolated_string_expression": lambda t: concatenated(t, {"string_content", "escape_sequence"}),
    "interpolation": first,
    "yield_statement": lambda t: new("yield", t, *flat(t)),
    "typeof_expression": number, "sizeof_expression": number, "default_expression": number,
}  # fmt: skip
CS_RENAME = {
    "integer_literal": "number", "real_literal": "number", "boolean_literal": "number",
    "initializer_expression": "array", "collection_expression": "array", "using_statement": "using_block",
    "verbatim_string_literal": "string_literal", "argument_list": "arguments",
    "bracketed_argument_list": "arguments", "predefined_type": "type", "array_type": "type",
    "throw_expression": "throw_statement", "anonymous_method_expression": "function_expression",
}  # fmt: skip

# ---- Go --------------------------------------------------------------------------------

GO_DROP = {"package_clause", "import_declaration", "type_declaration", "type_parameter_list",
           "fallthrough_statement"}  # fmt: skip
GO_NUMBERS = {"int", "int8", "int16", "int32", "int64", "uint", "uint8", "uint16", "uint32", "uint64",
              "float32", "float64", "byte", "rune", "string", "uintptr"}  # fmt: skip
GO_PACKAGES = {"strings", "strconv", "os", "bufio", "errors", "time", "rand", "unicode", "slices", "maps",
               "bytes", "sync", "utf8"}  # fmt: skip
GO_TYPES = ("slice_type", "map_type", "array_type", "channel_type", "struct_type", "type_identifier",
            "qualified_type", "generic_type", "pointer_type", "interface_type", "function_type",
            "implicit_length_array_type")  # fmt: skip


def _go_parameters(t):
    """`a, b int` declares two."""
    return [name(c, words(c)) for c in t.children_by_field_name("name")]


def _go_function(t):
    return new("function_declaration", t, name=t.child_by_field_name("name"),
               parameters=t.child_by_field_name("parameters"),
               body=t.child_by_field_name("body"))  # fmt: skip


def _go_list(t):
    return flat(t) if t is not None else []


def _go_vars(t):
    names = [name(c, words(c)) for c in t.children_by_field_name("name")]
    values, kind = _go_list(t.child_by_field_name("value")), t.child_by_field_name("type")
    if not values:
        if kind is None or kind.was != "array_type":
            return None
        return [declare(t, n, array(t, *flat(kind)[:1])) for n in names]
    return _go_assign(t, names, values, "=")


def _go_assign(t, lefts, rights, sign):
    if len(rights) == 1 and len(lefts) > 1:  # n, _ := f()
        lefts = [x for x in lefts if words(x) != "_"]
    if not [x for x in lefts if words(x) != "_"]:
        return None  # `_ = x` only quiets the compiler
    if sign not in ("=", ":="):
        return new("expression_statement", t, assign(t, lefts[0], rights[0], sign))
    if len(lefts) == len(rights) == 1:
        value = rights[0]
        if value.type == "call_expression":
            owner, called = callee(value.child_by_field_name("function"))
            args = flat(value.child_by_field_name("arguments"))
            if owner is None and called == "append" and len(args) > 1 and args[0].words == lefts[0].words:
                pushed = call(t, member(t, args[0], "push"), args[1:])
                return new("expression_statement", t, pushed)
        return declare(t, lefts[0], value)
    return together(t, lefts, rights)


def _go_for(t):
    body = t.child_by_field_name("body")
    head = next(iter(rest(t, body)), None) or number(t, "true")
    if head.type == "for_clause":
        return new("for_statement", t, body=body, **{
            to: head.child_by_field_name(field) for field, to in
            (("initializer", "initializer"), ("condition", "condition"), ("update", "increment"))
        })  # fmt: skip
    if head.type != "range_clause":
        return new("while_statement", t, condition=head, body=body)
    lefts, right = _go_list(head.child_by_field_name("left")), head.child_by_field_name("right")
    if len(lefts) == 2 and words(lefts[1]) != "_":
        return each(t, lefts[1], right, body)  # like Python's enumerate
    if right.type == "number":
        return count(t, words(lefts[0]) if lefts else "_", number(t), right, body)
    if lefts and words(lefts[0]) != "_":  # only the position
        return count(t, words(lefts[0]), number(t), member(right, right, "length"), body)
    return each(t, None, right, body)


def _go_if(t):
    start = t.child_by_field_name("initializer")
    found = when(t, t.child_by_field_name("condition"), t.child_by_field_name("consequence"),
                 t.child_by_field_name("alternative"))  # fmt: skip
    return [start, found] if start is not None else found


def _go_switch(t):
    start = t.child_by_field_name("initializer")
    branches = []
    for case in flat(t):
        if case.type in ("expression_case", "default_case"):
            values = case.child_by_field_name("value")
            branches.append((case, _go_list(values), rest(case, values)))
    found = switch(t, t.child_by_field_name("value"), branches)
    return [x for x in (start, found) if x is not None]


def _go_call(t):
    function, holder = t.child_by_field_name("function"), t.child_by_field_name("arguments")
    args = flat(holder) if holder is not None else []
    owner, called = callee(function)
    package = words(owner)
    if owner is None:
        if called == "make":
            return array(t, *args[1:2])
        if called in GO_NUMBERS and len(args) == 1:
            return call(t, "int", args)
        if called == "panic":
            return new("throw_statement", t, *args)
        return call(t, function, args)
    if package == "fmt":
        if called.startswith("Fprint"):
            args = args[1:]
        if called.lower().lstrip("f") in ("print", "println"):
            return call(t, "println", args)
        if called in ("Printf", "Fprintf"):
            return call(t, "printf", args)
        if called in ("Scan", "Scanln"):
            return call(t, "scanf", [number(t), *args])
        if called in ("Scanf", "Fscan", "Fscanln", "Sscan"):
            return call(t, "scanf", args)
    if called in ("ReadString", "ReadLine", "Text") and package not in GO_PACKAGES:
        return call(t, "readLine", ())
    if package == "sort" or (package == "slices" and called.startswith("Sort")):
        return call(t, "sort", args[:1])
    if package == "strconv" and called in ("Atoi", "Itoa", "ParseInt", "ParseFloat"):
        return call(t, "int", args[:1])
    if package == "strings" and called in ("Contains", "TrimSpace"):
        if called == "TrimSpace":
            return call(t, "trim", args)
        return call(t, member(t, args[0], "contains"), args[1:]) if len(args) == 2 else t
    if package in GO_PACKAGES or package == "math":
        return call(t, member(t, name(owner, "Library"), camel(called)), args)
    return call(t, function, args)


def _go_literal(t):
    kind, body = t.child_by_field_name("type"), t.child_by_field_name("body")
    if kind is None or kind.was in ("slice_type", "array_type", "map_type", "implicit_length_array_type"):
        return array(t, *flat(body))
    values = [last(c) if c.type == "keyed_element" else c for c in flat(body)]
    return new("object_creation_expression", t, type=Shape("type", t, (), "Struct"),
               arguments=new("arguments", t, *values))  # fmt: skip


def _go_unary(t):
    sign, operand = operator(t), t.child_by_field_name("operand")
    if sign in ("&", "<-"):
        return operand
    if sign == "*":
        return new("pointer_expression", t, operand)
    return unary(t, sign, operand)



GO = {
    **{kind: (lambda t: Shape("type", t, t.children)) for kind in GO_TYPES},
    "statement_list": flat, "var_declaration": flat, "const_declaration": flat, "var_spec_list": flat,
    "function_declaration": _go_function, "method_declaration": _go_function,
    "func_literal": lambda t: new("function_expression", t, parameters=t.child_by_field_name("parameters"),
                                  body=t.child_by_field_name("body")),
    "parameter_declaration": _go_parameters, "variadic_parameter_declaration": _go_parameters,
    "var_spec": _go_vars, "const_spec": _go_vars,
    "short_var_declaration": lambda t: _go_assign(t, flat(t.child_by_field_name("left")),
                                                  flat(t.child_by_field_name("right")), ":="),
    "assignment_statement": lambda t: _go_assign(t, flat(t.child_by_field_name("left")),
                                                 flat(t.child_by_field_name("right")), operator(t)),
    "return_statement": lambda t: new("return_statement", t, *(
        x for c in flat(t) for x in (flat(c) if c.type == "expression_list" else [c]))),
    "for_statement": _go_for, "if_statement": _go_if, "expression_switch_statement": _go_switch,
    "inc_statement": lambda t: step(t, first(t), "++"), "dec_statement": lambda t: step(t, first(t), "--"),
    "call_expression": _go_call, "unary_expression": _go_unary,
    "selector_expression": lambda t: member(t, t.child_by_field_name("operand"),
                                            words(t.child_by_field_name("field"))),
    "index_expression": lambda t: new("subscript_expression", t, *flat(t)),
    "slice_expression": lambda t: new("subscript_expression", t, *flat(t)),
    "literal_element": first, "composite_literal": _go_literal,
    "type_assertion_expression": lambda t: t.child_by_field_name("operand"),
    "type_conversion_expression": lambda t: t.child_by_field_name("operand"),
    "go_statement": flat, "defer_statement": flat,
}  # fmt: skip
GO_RENAME = {
    "source_file": "program", "int_literal": "number", "float_literal": "number", "nil": "null",
    "imaginary_literal": "number", "rune_literal": "number", "iota": "number",
    "interpreted_string_literal": "string_literal", "argument_list": "arguments",
    "literal_value": "array", "blank_identifier": "identifier",
}  # fmt: skip

# ---- PHP -------------------------------------------------------------------------------

PHP_DROP = {
    "text", "php_tag", "php_end_tag", "text_interpolation", "namespace_use_declaration", "base_clause",
    "class_interface_clause", "visibility_modifier", "static_modifier", "abstract_modifier",
    "final_modifier", "readonly_modifier", "primitive_type", "named_type", "optional_type", "union_type",
    "attribute_list", "global_declaration", "declare_statement", "anonymous_function_use_clause",
    "use_declaration", "include_expression", "include_once_expression", "require_expression",
    "require_once_expression", "escape_sequence", "type_list", "heredoc_start", "heredoc_end",
}  # fmt: skip
PHP_CALLS = {"count": "len", "sizeof": "len", "strlen": "len", "mb_strlen": "len", "intval": "int",
             "floatval": "int", "strval": "int", "print_r": "print", "var_dump": "print", "array_sum": "sum",
             "floor": "floor", "strrev": "reversed", "array_reverse": "reversed"}  # fmt: skip
PHP_SORTS = {"sort", "rsort", "usort", "asort", "arsort", "ksort", "krsort", "uasort", "uksort"}


def _php_call(t):
    function, holder = t.child_by_field_name("function"), t.child_by_field_name("arguments")
    args = flat(holder) if holder is not None else []
    called = words(function).lower().lstrip("\\") if function is not None and function.type == "identifier" else ""
    if called in ("readline", "fgets", "stream_get_line"):
        return call(t, "input", ())
    if called == "fscanf":
        return call(t, "scanf", args[1:])
    if called == "array_push" and len(args) > 1:
        return call(t, member(t, args[0], "push"), args[1:])
    if called == "in_array" and len(args) >= 2:
        return call(t, member(t, args[1], "includes"), args[:1])
    if called in ("array_key_exists", "key_exists") and len(args) == 2:
        return call(t, member(t, args[1], "has"), args[:1])
    if called == "isset" and len(args) == 1 and args[0].type == "subscript_expression":
        parts = flat(args[0])
        if len(parts) == 2:
            return call(t, member(t, parts[0], "has"), parts[1:])
    if called in PHP_SORTS:
        return call(t, "sort", args[:1])
    if called == "array_filter" and len(args) == 2:
        return call(t, "filter", args[::-1])
    if called == "array_map" and len(args) == 2:
        return call(t, "map", args)
    return call(t, name(function, PHP_CALLS.get(called, called)) if called else function, args)


def _php_owner(t):
    if t is None or words(t) in ("self", "static", "parent", "$this", "this"):
        return name(t, "this") if t is not None else None
    return t


def _php_member(t):
    owner = t.child_by_field_name("object") or t.child_by_field_name("scope") or first(t)
    called = t.child_by_field_name("name") or last(t)
    return member(t, _php_owner(owner), words(called))


def _php_member_call(t):
    return call(t, _php_member(t), flat(t.child_by_field_name("arguments")))


def _php_foreach(t):
    body = t.child_by_field_name("body")
    parts = rest(t, body)
    if len(parts) < 2:
        return t
    left = last(parts[1]) if parts[1].type == "pair" else parts[1]
    return each(t, left, parts[0], body or block(t, ()))


def _php_if(t):
    chain = None
    for part in reversed(t.children_by_field_name("alternative")):
        body = part.child_by_field_name("body")
        if part.type == "else_if_clause":
            chain = when(part, part.child_by_field_name("condition"), body or block(part, ()), chain)
        else:
            chain = body
    return when(t, t.child_by_field_name("condition"), t.child_by_field_name("body") or block(t, ()), chain)


def _php_assign(t):
    left, right = t.child_by_field_name("left"), t.child_by_field_name("right")
    if left is not None and left.type == "subscript_expression" and len(flat(left)) == 1:  # $a[] = 1
        return call(t, member(t, first(left), "push"), [right])
    if left is not None and left.type in ("list_literal", "array"):
        left = new("array_pattern", left, *flat(left))
    return assign(t, left, right)


def _php_match(t):
    branches = []
    for part in flat(t.child_by_field_name("body")):
        labels = part.child_by_field_name("conditional_expressions")
        branches.append((part, _go_list(labels), [part.child_by_field_name("return_expression")]))
    subject = t.child_by_field_name("condition")
    if words(subject).strip("() ").lower() == "true":  # match(true) tests each label
        subject = None
    return switch(t, subject, branches)


def _php_choice(t):
    then = t.child_by_field_name("body")
    condition, other = t.child_by_field_name("condition"), t.child_by_field_name("alternative")
    if then is None:  # $a ?: $b
        return binary(t, condition, "||", other)
    return new("ternary_expression", t, condition=condition, consequence=then, alternative=other)


def _php_echo(t):
    args = [x for c in flat(t) for x in (flat(c) if c.type == "sequence_expression" else [c])]
    return new("expression_statement", t, call(t, "println", args))


def _php_binary(t):
    sign = operator(t).lower()
    sign = {".": "+", "<=>": "<", "xor": "||"}.get(sign, sign)
    return binary(t, t.child_by_field_name("left"), sign, t.child_by_field_name("right"))


def _php_new(t):
    args = next((c for c in flat(t) if c.type == "arguments"), None) or new("arguments", t)
    made = next(iter(rest(t, args)), None)
    return new("object_creation_expression", t, type=Shape("type", t, (), words(made)), arguments=args)


def _php_variable(t):
    return name(t, words(t).lstrip("$&"))


def _php_name(t):
    return Shape("string", t) if words(t) == "PHP_EOL" else name(t, words(t))


PHP_PLAIN = {"string_content", "escape_sequence", "string"}
PHP = {
    "variable_name": _php_variable, "name": _php_name, "by_ref": first,
    "qualified_name": lambda t: name(t, words(last(t))), "relative_scope": lambda t: name(t, "this"),
    "namespace_definition": lambda t: _go_list(t.child_by_field_name("body")),
    "simple_parameter": lambda t: t.child_by_field_name("name"),
    "variadic_parameter": lambda t: t.child_by_field_name("name"),
    "property_promotion_parameter": lambda t: t.child_by_field_name("name"),
    "class_declaration": class_, "trait_declaration": class_, "interface_declaration": class_,
    "enum_declaration": class_, "enum_case": nothing,
    "property_declaration": flat, "const_declaration": flat, "function_static_declaration": flat,
    "property_element": lambda t: declare(t, t.child_by_field_name("name"), t.child_by_field_name("default_value")),
    "static_variable_declaration": lambda t: declare(t, t.child_by_field_name("name"),
                                                     t.child_by_field_name("value")),
    "const_element": lambda t: declare(t, first(t), last(t)),
    "echo_statement": _php_echo, "print_intrinsic": lambda t: call(t, "print", flat(t)),
    "function_call_expression": _php_call, "member_call_expression": _php_member_call,
    "nullsafe_member_call_expression": _php_member_call, "scoped_call_expression": _php_member_call,
    "member_access_expression": _php_member, "nullsafe_member_access_expression": _php_member,
    "class_constant_access_expression": _php_member, "scoped_property_access_expression": _php_member,
    "argument": last, "array_element_initializer": flat,
    "foreach_statement": _php_foreach, "if_statement": _php_if, "assignment_expression": _php_assign,
    "reference_assignment_expression": _php_assign,
    "augmented_assignment_expression": lambda t: assign(
        t, t.child_by_field_name("left"), t.child_by_field_name("right"),
        "+=" if operator(t) == ".=" else operator(t)),
    "binary_expression": _php_binary, "match_expression": _php_match, "conditional_expression": _php_choice,
    "unary_op_expression": lambda t: unary(t, operator(t), first(t)), "error_suppression_expression": first,
    "encapsed_string": lambda t: concatenated(t, PHP_PLAIN), "heredoc_body": flat,
    "heredoc": lambda t: concatenated(t, PHP_PLAIN), "shell_command_expression": lambda t: Shape("string", t),
    "object_creation_expression": _php_new, "cast_type": nothing,
    "for_statement": lambda t: new("for_statement", t, body=t.child_by_field_name("body") or block(t, ()), **{
        to: t.child_by_field_name(field) for field, to in
        (("initialize", "initializer"), ("condition", "condition"), ("update", "increment"))}),
}  # fmt: skip
PHP_RENAME = {
    "colon_block": "block", "array_creation_expression": "array", "nowdoc": "string",
    "anonymous_function": "function_expression", "throw_expression": "throw_statement",
    "boolean": "number", "yield_expression": "yield",
}  # fmt: skip

# ---- Kotlin ----------------------------------------------------------------------------

KT_DROP = {
    "package_header", "import", "modifiers", "type_parameters", "type_alias", "primary_constructor",
    "delegation_specifiers", "enum_entry", "annotation", "file_annotation", "getter", "setter",
    "type_constraints", "type_arguments", "function_type", "constructor_delegation_call", "label",
    "shebang", "property_delegate",
}  # fmt: skip
KT_WORDS = {"null": "null", "true": "number", "false": "number", "break": "break_statement",
            "continue": "continue_statement", "this": "identifier"}  # fmt: skip
KT_COLLECTIONS = re.compile(r"(mutable|empty|array)?(List|Set|Map|ArrayDeque)?Of(Nulls)?|"
                            r"(mutable|empty|sorted|hash|linked)(List|Set|Map)(Of)?|"
                            r"(int|long|double|char|boolean|float|array|list|set|map)(Array|List)?Of|"
                            r"(Int|Long|Double|Char|Boolean|Float|Byte|Short)?Array")  # fmt: skip
KT_CAST = re.compile(r"to(Int|Long|Double|Float|String|Char|Short|Byte)(OrNull)?|trim")
KT_CALLS = {"readln": "readLine", "readlnOrNull": "readLine", "maxOf": "max", "minOf": "min"}
KT_METHODS = {"count": "size", "addLast": "add", "sorted": "sort", "sortedDescending": "sort",
              "sortDescending": "sort", "sortBy": "sort", "sortedBy": "sort"}  # fmt: skip
KT_BITS = {"and": "&", "or": "|", "xor": "^", "shl": "<<", "shr": ">>", "ushr": ">>>"}


def _kt_word(t):
    return Shape(KT_WORDS.get(words(t), "identifier"), t)


def _kt_function(t):
    body = next((c for c in flat(t) if c.was == "function_body"), None)
    if body is None:
        body = next((c for c in flat(t) if c.type == "block"), None)
    return new("function_declaration", t, name=t.child_by_field_name("name"),
               parameters=next((c for c in flat(t) if c.type == "formal_parameters"), None),
               body=body)  # fmt: skip


def _kt_body(t):
    inner = first(t)
    if inner is not None:
        inner.was = "function_body"
    return inner


def _kt_property(t):
    target = next((c for c in flat(t) if c.type in ("identifier", "pattern_list")), None)
    values = [c for c in rest(t, target) if c.type != "type"]
    return declare(t, target, values[-1]) if target is not None and values else None


def _kt_lambda(t):
    holder = next((c for c in flat(t) if c.type == "formal_parameters"), None)
    inside = rest(t, holder)
    if holder is None:
        implicit = [name(t, "it")] if re.search(r"\bit\b", words(t)) else []
        holder = new("formal_parameters", t, *implicit)
    single = len(inside) == 1 and inside[0].type not in ("assignment_expression", "for_statement", "block")
    return new("lambda_expression", t, parameters=holder, body=inside[0] if single else block(t, inside))


def _kt_loop(t, variable, value, body):
    """for (variable in value), where value may be a range."""
    sign, by = "<=", None
    parts = flat(value)
    if value.type == "infix_expression" and words(parts[1]) == "step":
        value, by = parts[0], parts[2]
        parts = flat(value)
    if value.type == "infix_expression" and words(parts[1]) in ("until", "downTo"):
        sign = "<" if words(parts[1]) == "until" else ">="
        return count(t, words(variable), parts[0], parts[2], body, sign, by)
    if value.type == "range_expression" and len(parts) == 2:
        sign = "<" if any(c.type == "..<" for c in value.children) else "<="
        return count(t, words(variable), parts[0], parts[1], body, sign, by)
    owner, called = callee(value)
    if owner is not None and called == "indices":
        return count(t, words(variable), number(t), member(value, owner, "length"), body)
    if variable.type == "pattern_list" and value.type == "call_expression":
        owner, called = callee(value.child_by_field_name("function"))
        if owner is not None and called == "withIndex":
            return each(t, last(variable), owner, body)
    return each(t, variable, value, body)


def _kt_for(t):
    parts = flat(t)
    return _kt_loop(t, parts[0], parts[1], parts[2] if len(parts) > 2 else block(t, ()))


def _kt_while(t):
    condition = t.child_by_field_name("condition")
    body = next(iter(rest(t, condition)), None) or block(t, ())
    kind = "do_statement" if t.was == "do_while_statement" else "while_statement"
    return new(kind, t, condition=condition, body=body)


def _kt_if(t):
    condition = t.child_by_field_name("condition")
    parts = rest(t, condition) or [block(t, ())]
    return when(t, condition, parts[0], parts[1] if len(parts) > 1 else None)


def _kt_when(t):
    entries = [c for c in flat(t) if c.type == "when_entry"]
    subject = next(iter(rest(t, *entries)), None)
    branches = []
    for entry in entries:
        labels = entry.children_by_field_name("condition")
        branches.append((entry, labels, rest(entry, *labels)))
    return switch(t, subject, branches)


def _kt_call(t):
    function, *others = flat(t)
    args = [x for c in others for x in (flat(c) if c.type == "arguments" else [c])]
    if function.type == "call_expression" and args:  # f(1) { ... }: the block is one more argument
        inner = function.child_by_field_name("function")
        args = flat(function.child_by_field_name("arguments")) + args
        function = inner
    owner, called = callee(function)
    if owner is None:
        if called == "repeat" and len(args) == 2 and args[1].type == "lambda_expression":
            body = args[1].child_by_field_name("body")
            named = flat(args[1].child_by_field_name("parameters"))
            return count(t, words(named[0]) if named else "it", number(t), args[0], body)
        if KT_COLLECTIONS.fullmatch(called):
            return array(t, *(a for a in args if a.type != "lambda_expression"))
        if called[:1].isupper():
            return new("object_creation_expression", t, type=Shape("type", t, (), called),
                       arguments=new("arguments", t, *args))  # fmt: skip
        return call(t, name(function, KT_CALLS.get(called, called)) if called else function, args)
    if KT_CAST.fullmatch(called) and not args:
        return call(t, member(t, owner, "intValue"), ())
    return call(t, member(function, owner, KT_METHODS.get(called, called)), args)


def _kt_infix(t):
    parts = flat(t)
    if len(parts) != 3:
        return t
    sign = words(parts[1])
    if sign == "to":
        return [parts[0], parts[2]]
    if sign in KT_BITS:
        return binary(t, parts[0], KT_BITS[sign], parts[2])
    if sign in ("until", "downTo", "step"):
        return t  # the loop around it reads this
    return call(t, member(t, parts[0], sign), parts[2:])


def _kt_unary(t):
    sign = operator(t)
    return first(t) if sign == "!!" else unary(t, sign, first(t))


def _kt_binary(t):
    sign = operator(t)
    return binary(t, t.child_by_field_name("left"), "??" if sign == "?:" else sign,
                  t.child_by_field_name("right"))  # fmt: skip


def _kt_string(t):
    """The parser leaves "$name" inside the text; "${...}" it reads."""
    names = [new("template_substitution", t, name(t, n)) for n in re.findall(r"\$([A-Za-z_]\w*)", words(t))]
    return new("template_string", t, *names, *(c for c in flat(t) if c.type == "template_substitution"))


def _kt_try(t):
    parts = flat(t)
    if not parts:
        return None
    parts[0].field = "body"
    return new("try_statement", t, *parts)


KT = {
    "identifier": _kt_word, "function_declaration": _kt_function, "function_body": _kt_body,
    "secondary_constructor": lambda t: new("constructor_declaration", t, name=name(t, "constructor"),
                                           parameters=next((c for c in flat(t) if c.type == "formal_parameters"), None),
                                           body=next((c for c in flat(t) if c.type == "block"), None)),
    "class_declaration": class_, "object_declaration": class_, "companion_object": class_,
    "anonymous_initializer": flat, "parameter": lambda t: name(t, words(first(t))),
    "variable_declaration": lambda t: name(t, words(first(t))), "property_declaration": _kt_property,
    "multi_variable_declaration": lambda t: new("pattern_list", t, *flat(t)),
    "lambda_literal": _kt_lambda, "annotated_lambda": first, "anonymous_function": _kt_function,
    "for_statement": _kt_for, "while_statement": _kt_while, "do_while_statement": _kt_while,
    "if_expression": _kt_if, "when_expression": _kt_when, "when_subject": last,
    "range_test": first, "type_test": number, "call_expression": _kt_call, "value_argument": last,
    "navigation_expression": lambda t: member(t, first(t), words(last(t))),
    "infix_expression": _kt_infix, "unary_expression": _kt_unary, "binary_expression": _kt_binary,
    "assignment": lambda t: assign(t, t.child_by_field_name("left"), t.child_by_field_name("right"), operator(t)),
    "in_expression": lambda t: binary(t, t.child_by_field_name("left"), "in", t.child_by_field_name("right")),
    "is_expression": first, "as_expression": first, "string_literal": _kt_string,
    "index_expression": lambda t: new("subscript_expression", t, *flat(t)),
    "try_expression": _kt_try, "finally_block": flat,
    "catch_block": lambda t: new("catch_clause", t, body=next((c for c in flat(t) if c.type == "block"), None)),
    "this_expression": lambda t: name(t, "this"), "super_expression": lambda t: name(t, "this"),
}  # fmt: skip
KT_RENAME = {
    "source_file": "program", "user_type": "type", "nullable_type": "type", "number_literal": "number",
    "float_literal": "number", "return_expression": "return_statement", "throw_expression": "throw_statement",
    "function_value_parameters": "formal_parameters", "lambda_parameters": "formal_parameters",
    "value_arguments": "arguments", "interpolation": "template_substitution",
    "multiline_string_literal": "string_literal", "collection_literal": "array",
    "enum_class_body": "class_body",
}  # fmt: skip
KT["multiline_string_literal"] = _kt_string

LANGUAGE = {
    "typescript": (TS_DROP, TS_RENAME, TS), "tsx": (TS_DROP, TS_RENAME, TS),
    "csharp": (CS_DROP, CS_RENAME, CS), "go": (GO_DROP, GO_RENAME, GO),
    "php": (PHP_DROP, PHP_RENAME, PHP), "kotlin": (KT_DROP, KT_RENAME, KT),
}  # fmt: skip

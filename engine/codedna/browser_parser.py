"""Syntax trees inside a web browser.

The native tree-sitter library has no browser build for every language, so the website
parses with its JavaScript version and passes the tree over as flat arrays. This module
rebuilds it with just the parts of the tree-sitter interface that the engine uses.
"""

FIELDS = 10  # integers per node


class Node:
    __slots__ = (
        "_source",
        "children",
        "end_byte",
        "end_point",
        "field",
        "has_error",
        "is_named",
        "start_byte",
        "start_point",
        "type",
    )  # fmt: skip

    @property
    def text(self):
        return self._source[self.start_byte : self.end_byte]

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


class Cursor:
    def __init__(self, root):
        self._path = [([root], 0)]  # (siblings, position), from the root down

    @property
    def node(self):
        siblings, position = self._path[-1]
        return siblings[position]

    @property
    def field_name(self):
        return self.node.field

    def goto_first_child(self):
        children = self.node.children
        if children:
            self._path.append((children, 0))
        return bool(children)

    def goto_next_sibling(self):
        siblings, position = self._path[-1]
        if position + 1 >= len(siblings):
            return False
        self._path[-1] = (siblings, position + 1)
        return True

    def goto_parent(self):
        if len(self._path) == 1:
            return False
        self._path.pop()
        return True


class Tree:
    def __init__(self, root):
        self.root_node = root

    def walk(self):
        return Cursor(self.root_node)


def _byte_offsets(data):
    """Byte offset of every UTF-16 unit, which is how JavaScript counts; None if equal."""
    if data.isascii():
        return None
    offsets, at = [], 0
    for char in data.decode("utf8"):
        offsets.append(at)
        if ord(char) > 0xFFFF:  # two units in UTF-16
            offsets.append(at)
        at += len(char.encode("utf8"))
    offsets.append(at)
    return offsets


def build_tree(names, rows, data, has_error):
    """`rows` holds, for each node in pre-order: type, start, end, start row, start column,
    end row, end column, field (or -1), named, depth. Types and fields index `names`."""
    offsets, open_nodes, root = _byte_offsets(data), [], None
    for at in range(0, len(rows), FIELDS):
        kind, start, end, row, column, end_row, end_column, field, named, depth = rows[
            at : at + FIELDS
        ]
        node = Node()
        node.type, node.field = names[kind], names[field] if field >= 0 else None
        node.start_byte = offsets[start] if offsets else start
        node.end_byte = offsets[end] if offsets else end
        node.start_point, node.end_point = (row, column), (end_row, end_column)
        node.is_named, node.children, node._source = bool(named), [], data
        node.has_error = False
        del open_nodes[depth:]
        if open_nodes:
            open_nodes[-1].children.append(node)
        else:
            root = node
        open_nodes.append(node)
    root.has_error = has_error  # only asked of the whole file
    return Tree(root)


def parse_tree(data, language):
    import js  # provided by Pyodide

    found = js.parseFlat(language, data.decode("utf8"))
    return build_tree(found.names.to_py(), found.data.to_py().tolist(), data, bool(found.error))

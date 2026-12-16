"""Undo restructuring: expand helper functions, fold throwaway variables, unroll recursion.

Splitting code into helpers (or merging it back) changes a program's outline but not what
it does. These passes rewrite the IR so both versions look the same. They only ever make
programs easier to compare; nothing here is executed.
"""

from .ir import Node, message_values

MAX_GROWTH = 3  # expansion may add at most this many times the program's own size...
MIN_GROWTH = 2_000  # ...or this many nodes, whichever is larger
MAX_RETURNS = 6  # helpers returning from more branches than this stay as they are
COMMUTATIVE_STEPS = {"ADD", "MUL"}


def size_of(node):
    return sum(1 for _ in node.walk())


# ---- finding nodes ------------------------------------------------------------------


def _outside_blocks(node):
    """(parent, index, child) for descendants that are not inside a nested BLOCK or FUNC."""
    stack = [node]
    while stack:
        current = stack.pop()
        for i, child in enumerate(current.children):
            yield current, i, child
            if child.kind not in ("BLOCK", "FUNC"):
                stack.append(child)


def _inside(node):
    """All descendants, not entering nested functions."""
    stack = list(node.children)
    while stack:
        current = stack.pop()
        yield current
        if current.kind != "FUNC":
            stack.extend(current.children)


def _returns(statements):
    return [n for s in statements for n in (s, *_inside(s)) if n.kind == "RETURN"]


# ---- helper functions ---------------------------------------------------------------


class _Expander:
    def __init__(self, root):
        self.root = root
        named = {}
        for child in root.children:
            if child.kind == "FUNC" and child.text:
                named.setdefault(child.text, []).append(child)
        functions = {name: group[0] for name, group in named.items() if len(group) == 1}
        calls = {name: {n.text for n in f.walk() if n.kind == "CALL" and n.text in functions}
                 for name, f in functions.items()}  # fmt: skip
        self.functions = {n: f for n, f in functions.items() if not _reaches(calls, n)}
        self.calls = calls
        self.sizes = {}
        self.budget = max(MIN_GROWTH, MAX_GROWTH * size_of(root))
        self.serial = 0

    def run(self):
        called = {n.text for n in self.root.walk() if n.kind == "CALL"}
        done = set()
        for name in _callees_first(self.calls, self.functions):  # helpers of helpers first
            self._expand_lists(self.functions[name])
            self.sizes[name] = size_of(self.functions[name])
            done.add(name)
        for child in self.root.children:
            if child.kind != "FUNC" or child.text not in done:
                self._expand_lists(child)
        self.root.children = self._statements(self.root.children)
        # A helper whose every call was expanded has nothing left to show on its own.
        left = {n.text for n in self.root.walk() if n.kind in ("CALL", "VAR")}
        self.root.children = [
            c for c in self.root.children
            if not (c.kind == "FUNC" and c.text in self.functions
                    and c.text in called and c.text not in left)
        ]  # fmt: skip

    def _expand_lists(self, node):
        for block in [n for n in node.walk() if n.kind == "BLOCK"]:
            block.children = self._statements(block.children)

    def _statements(self, statements):
        out = []
        for statement in statements:
            pending = [statement]
            while pending:
                current = pending.pop(0)
                replaced = None if current.kind == "FUNC" else self._expand_one(current)
                if replaced is None:
                    out.append(current)
                else:
                    pending = replaced + pending
        return out

    def _expand_one(self, statement):
        """Expand one helper call in `statement`; None if there is nothing to expand."""
        holder = Node("HOLDER", [statement])
        for parent, index, call in _outside_blocks(holder):
            function = self.functions.get(call.text) if call.kind == "CALL" else None
            if function is None or len(call.children) != len(function.children) - 1:
                continue
            cost = self.sizes.get(call.text, 0) + size_of(call)
            if not cost or cost * 2 > self.budget:
                continue
            result = self._inline(holder, statement, parent, index, call, function)
            if result is not None:
                self.budget -= cost
                return result
        return None

    def _inline(self, holder, statement, parent, index, call, function):
        body = self._bind(function, call)
        returns = _returns(body)
        alone = parent is holder

        def substitute(value):
            parent.children[index] = value
            return holder.children[0]

        if len(body) == 1 and body[0].kind == "RETURN" and len(body[0].children) == 1:
            return [substitute(body[0].children[0])]
        if statement.kind == "LOOP" or statement.pinned:
            return None  # the call runs every time round; its statements cannot move out
        if not returns:
            return body if alone else None
        if len(returns) == 1 and body[-1] is returns[0]:
            value = returns[0].children
            if alone:
                return body[:-1] + value
            return [*body[:-1], substitute(value[0])] if len(value) == 1 else None
        if len(returns) > MAX_RETURNS or size_of(statement) > 30 or not _all_at_end(body):
            return None
        if statement.kind == "RETURN" and len(statement.children) == 1 and parent is statement:
            return body

        def finish(value):
            if alone:
                return list(value.children)
            parent.children[index] = value.children[0] if value.children else Node("LIT")
            copy = statement.copy()
            parent.children[index] = call
            return [copy]

        self.budget -= size_of(statement) * len(returns)
        return _replace_returns(body, finish)

    def _bind(self, function, call):
        """A copy of the body with parameters replaced by the call's arguments."""
        self.serial += 1
        *params, block = function.children
        body = block.copy()
        for node in body.walk():
            node.unit = node.unit or function.text
        own = {n.children[0].text for n in _inside(body)
               if n.kind == "ASSIGN" and n.children[0].kind == "VAR"}  # fmt: skip
        before, values = [], {}
        for param, argument in zip(params, call.children):
            uses = [n for n in _inside(body) if n.kind == "VAR" and n.text == param.text]
            written = param.text in own
            if argument.kind == "VAR" or (not written and (
                    argument.kind == "LIT" or len(uses) <= 1)):  # fmt: skip
                values[param.text] = argument
            else:
                target = Node("VAR", [], param.text)
                _place(target, argument)
                binding = Node("ASSIGN", [target, argument])
                _place(binding, argument)
                before.append(binding)
                own.add(param.text)
        tag = f"@{self.serial}"
        stack = [body]
        while stack:
            node = stack.pop()
            for i, child in enumerate(node.children):
                if child.kind == "VAR" and child.text in values:
                    copy = values[child.text].copy()
                    for n in copy.walk():  # shown where the parameter stood
                        _place(n, child)
                        n.unit = child.unit
                    node.children[i] = copy
                    continue
                if child.kind == "VAR" and child.text in own:
                    child.text += tag  # this call's own local variable
                stack.append(child)
        for binding in before:
            binding.children[0].text += tag
        return before + body.children


def _place(node, origin):
    node.start_byte, node.end_byte = origin.start_byte, origin.end_byte
    node.start_line, node.end_line = origin.start_line, origin.end_line


def _reaches(calls, start):
    seen, stack = set(), list(calls[start])
    while stack:
        name = stack.pop()
        if name == start:
            return True
        if name not in seen:
            seen.add(name)
            stack.extend(calls[name])
    return False


def _callees_first(calls, functions):
    order, seen = [], set()
    for start in functions:
        stack = [(start, False)]
        while stack:
            name, done = stack.pop()
            if done:
                order.append(name)
            elif name not in seen and name in functions:
                seen.add(name)
                stack.append((name, True))
                stack.extend((c, False) for c in sorted(calls[name]))
    return order


def _all_at_end(statements):
    """True if every RETURN is the last thing its path does."""
    if not statements:
        return True
    *early, last = statements
    if _returns(early):
        return False
    if last.kind == "RETURN":
        return True
    if last.kind == "IF":
        return all(_all_at_end(b.children) for b in last.children if b.kind == "BLOCK")
    return not _returns([last])


def _replace_returns(statements, finish):
    out = []
    for s in statements:
        if s.kind == "RETURN":
            out += finish(s)
            continue
        if s.kind == "IF":
            for block in s.children:
                if block.kind == "BLOCK":
                    block.children = _replace_returns(block.children, finish)
        out.append(s)
    return out


def inline_functions(root):
    """Replace calls to the program's own small helpers by their bodies; True if any were."""
    if not any(c.kind == "FUNC" for c in root.children):
        return False
    expander = _Expander(root)
    expander.run()
    for node in root.walk():
        if node.kind == "OUT":  # a helper may have returned message text
            node.children = message_values(node.children)
    return expander.serial > 0


# ---- throwaway variables ------------------------------------------------------------

EFFECTS = {"CALL", "IN", "OUT", "APPEND", "SORT", "REVERSE", "THROW", "RETURN", "BREAK",
           "CONTINUE", "GOTO", "LABEL", "TRY", "CATCH"}  # fmt: skip
REACH = 40  # statements to look ahead for the variable's only use


def fold_temporaries(root):
    """`r = n % 10; print(r)` becomes `print(n % 10)`.

    Only for a variable written once and read once, later in the same statement list, and
    only if nothing in between could change the value. Unrelated statements in between
    don't matter, so the result doesn't depend on how independent lines are ordered.
    """
    scopes = [root] + [n for n in root.walk() if n.kind == "FUNC"]
    for scope in scopes:
        mentions = {}
        for n in (scope.walk() if scope is root else _inside(scope)):
            if n.kind in ("VAR", "PARAM", "FIELD"):
                mentions[n.text] = mentions.get(n.text, 0) + 1
        blocks = [n for n in (scope, *_inside(scope)) if n.kind in ("BLOCK", "PROGRAM")]
        for block in blocks:
            statements = block.children
            for i in range(len(statements) - 2, -1, -1):
                if _fold(statements, i, mentions):
                    del statements[i]


def _fold(statements, i, mentions):
    first = statements[i]
    if first.kind != "ASSIGN" or first.pinned or len(first.children) != 2:
        return False
    target, value = first.children
    if target.kind != "VAR" or not target.text or mentions.get(target.text) != 2:
        return False
    kinds = {n.kind for n in value.walk()}
    if kinds & {"COLL", "LOOP", "BLOCK", "FUNC"}:
        return False
    reads = {n.text for n in value.walk() if n.kind == "VAR"}
    touches_memory = bool(kinds & {"INDEX", "FIELD", "LEN"})
    for statement in statements[i + 1 : i + 1 + REACH]:
        if statement.kind not in ("LOOP", "FUNC"):  # a loop would compute it every round
            for parent, index, node in _outside_blocks(statement):
                if node.kind == "VAR" and node.text == target.text:
                    if parent.kind == "ASSIGN" and index == 0:
                        return False  # written again, not read
                    parent.children[index] = value
                    return True
        if _could_change(statement, reads, bool(kinds & EFFECTS), touches_memory):
            return False
    return False


def _could_change(statement, reads, has_effects, touches_memory):
    """Might running `statement` first change a value that reads these variables?"""
    for n in (statement, *_inside(statement)):
        if n.kind in EFFECTS and (has_effects or touches_memory or n.kind != "OUT"):
            return True
        if n.kind == "ASSIGN":
            written = n.children[0]
            if written.kind != "VAR":
                if touches_memory:
                    return True
            elif not written.text or written.text in reads:
                return True
    return False


# ---- recursion (thorough mode) ------------------------------------------------------


def recursion_to_loops(root):
    """Simple self-recursion written as the loop it performs."""
    for function in [n for n in root.walk() if n.kind == "FUNC" and n.text]:
        selves = [n for n in function.walk() if n.kind == "CALL" and n.text == function.text]
        *params, body = function.children
        if len(selves) != 1 or not params or len(selves[0].children) != len(params):
            continue
        loop = _as_loop(function, [p.text for p in params], body.children, selves[0])
        if loop is not None:
            body.children = loop


def _as_loop(function, params, statements, call):
    """The statements as a loop, or None if the recursion has another form."""
    if not statements or statements[0].kind != "IF" or len(statements[0].children) < 2:
        return None
    guard, rest = statements[0], statements[1:]
    test, first = guard.children[0], guard.children[1].children
    second = guard.children[2].children if len(guard.children) > 2 else rest
    if len(guard.children) > 2 and rest:
        return None
    base, again = (second, first) if _mentions(first, call) else (first, second)
    if not again or not _mentions(again[-1:], call) or _mentions(base, call):
        return None
    *work, last = again
    if _returns(work) or _mentions(work, call):
        return None
    step = _updates(function, params, call)

    def loop(body):
        block = Node("BLOCK", body)
        node = Node("LOOP", [test, block])
        _place(block, guard)
        _place(node, guard)
        return node

    if last is call:  # void: work, then recurse
        ending = [s for s in base if s.kind != "RETURN" or s.children]
        return [loop(work + step), *ending]
    if last.kind != "RETURN" or len(last.children) != 1:
        return None
    value = last.children[0]
    if value is call:  # tail recursion
        return [loop(work + step), *base]
    if (value.kind in COMMUTATIVE_STEPS and call in value.children and len(value.children) == 2
            and len(base) == 1 and base[0].kind == "RETURN" and len(base[0].children) == 1):  # fmt: skip
        other = value.children[0] if value.children[1] is call else value.children[1]

        def acc():
            node = Node("VAR", [], "$acc")
            _place(node, last)
            return node

        grow = Node("ASSIGN", [acc(), Node(value.kind, [other, acc()])])
        start, end = Node("ASSIGN", [acc(), base[0].children[0]]), Node("RETURN", [acc()])
        for node in (grow, grow.children[1], start, end):
            _place(node, last)
        return [start, loop([*work, grow, *step]), end]
    return None


def _mentions(statements, call):
    return any(n is call for s in statements for n in s.walk())


def _updates(function, params, call):
    """Parameter updates for the next round, with a temporary where order matters."""
    moves = [(p, a) for p, a in zip(params, call.children)
             if not (a.kind == "VAR" and a.text == p)]  # fmt: skip
    written, before, after = set(), [], []
    for name, argument in moves:
        reads = {n.text for n in argument.walk() if n.kind == "VAR"}
        if reads & written:  # needs the old value of something already updated
            temp = f"$n{len(before)}"
            before.append((temp, argument))
            argument = Node("VAR", [], temp)
            _place(argument, call)
        after.append((name, argument))
        written.add(name)
    out = []
    for name, argument in before + after:
        target = Node("VAR", [], name)
        node = Node("ASSIGN", [target, argument])
        _place(target, call)
        _place(node, call)
        out.append(node)
    return out

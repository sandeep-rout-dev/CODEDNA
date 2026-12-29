"""Parse with the native tree-sitter library."""

from functools import cache

import tree_sitter_c
import tree_sitter_c_sharp
import tree_sitter_cpp
import tree_sitter_go
import tree_sitter_java
import tree_sitter_javascript
import tree_sitter_kotlin
import tree_sitter_php
import tree_sitter_python
import tree_sitter_typescript
from tree_sitter import Language, Parser

GRAMMARS = {
    "c": tree_sitter_c.language,
    "cpp": tree_sitter_cpp.language,
    "java": tree_sitter_java.language,
    "javascript": tree_sitter_javascript.language,
    "python": tree_sitter_python.language,
    "typescript": tree_sitter_typescript.language_typescript,
    "tsx": tree_sitter_typescript.language_tsx,
    "csharp": tree_sitter_c_sharp.language,
    "go": tree_sitter_go.language,
    "php": tree_sitter_php.language_php,
    "kotlin": tree_sitter_kotlin.language,
}


@cache
def _language(name):
    return Language(GRAMMARS[name]())


def parse_tree(data, language):
    return Parser(_language(language)).parse(data)

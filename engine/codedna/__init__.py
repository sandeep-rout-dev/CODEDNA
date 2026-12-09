"""CodeDNA engine: compare programs by their language-neutral structure."""

from .batch import BatchResult, Pair, Submission, analyse_batch
from .ir import Node, Token
from .parsing import SourceError, detect_language
from .pipeline import Program, normalise
from .similarity import Comparison, Region, compare, prepare

__all__ = [
    "BatchResult", "Comparison", "Node", "Pair", "Program", "Region", "SourceError",
    "Submission", "Token", "analyse_batch", "compare", "detect_language", "normalise",
    "prepare",
]  # fmt: skip

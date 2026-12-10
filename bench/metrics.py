"""Metrics for pair classification. Labels: 1 = plagiarised pair, 0 = not.

- AUC: chance that a random plagiarised pair outscores a random innocent one (ties count
  half). Threshold-free, so it compares tools whose scores live on different scales.
- Average precision: area under the precision-recall curve, for ranked review lists.
- Precision, recall and F1 at a threshold chosen on *training* pairs only.
"""

from bisect import bisect_left, bisect_right


def auc(positives, negatives):
    """Mann-Whitney U / (|P| x |N|), in O((P + N) log N) with binary search."""
    if not positives or not negatives:
        return float("nan")
    ordered = sorted(negatives)
    wins = 0.0
    for p in positives:
        below = bisect_left(ordered, p)
        ties = bisect_right(ordered, p) - below
        wins += below + 0.5 * ties
    return wins / (len(positives) * len(negatives))


def prf(scores, labels, threshold):
    flagged = [y for s, y in zip(scores, labels) if s >= threshold]
    true_pos = sum(flagged)
    total_pos = sum(labels)
    precision = true_pos / len(flagged) if flagged else 0.0
    recall = true_pos / total_pos if total_pos else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return precision, recall, f1


def best_threshold(scores, labels):
    """The observed score that gives the best F1 (higher threshold wins ties)."""
    candidates = sorted(set(scores), reverse=True)
    return max(candidates, key=lambda t: (prf(scores, labels, t)[2], t))


def average_precision(scores, labels):
    ranked = sorted(zip(scores, labels), key=lambda x: -x[0])
    total_pos = sum(labels)
    if not total_pos:
        return float("nan")
    hits, total = 0, 0.0
    for rank, (_, y) in enumerate(ranked, 1):
        if y:
            hits += 1
            total += hits / rank
    return total / total_pos

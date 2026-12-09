"""A small "class" with a known history, shared by the Phase 3 tests."""

from datetime import datetime, timedelta

from test_similarity import DISGUISED, INDEPENDENT, ORIGINAL

# A second, independent disguise of ORIGINAL: renamed, plus one unused variable (line 9).
SECOND = """def stats(nums):
    acc = 0
    cnt = 0
    for x in nums:
        acc += x
        cnt += 1
    big = max(nums)
    small = min(nums)
    temp = 0
    mean = acc / cnt
    spread = big - small
    print(mean)
    print(spread)
    return mean, spread
"""

UNRELATED = """def gcd(a, b):
    while b:
        a, b = b, a % b
    return a

print(gcd(int(input()), int(input())))
"""

START = datetime(2026, 3, 1, 9, 0)


def at(hours):
    return START + timedelta(hours=hours)


__all__ = ["DISGUISED", "INDEPENDENT", "ORIGINAL", "SECOND", "UNRELATED", "at"]

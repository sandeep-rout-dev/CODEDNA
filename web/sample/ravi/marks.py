import sys
from functools import reduce


def step(so_far, mark):
    total, high, low, passed = so_far
    return total + mark, max(high, mark), min(low, mark), passed + (mark >= 40)


marks = [int(n) for n in sys.stdin.read().split()]
total, high, low, passed = reduce(step, marks, (0, marks[0], marks[0], 0))
print(f"average = {total / len(marks):.2f}")
print(f"highest = {high}")
print(f"lowest = {low}")
print(f"passed = {passed}")

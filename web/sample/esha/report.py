def read_marks():
    marks = {}
    while True:
        line = input("Name and mark: ").strip()
        if line == "":
            break
        name, mark = line.rsplit(" ", 1)
        marks[name] = int(mark)
    return marks


def describe(marks):
    best_name, worst_name = None, None
    passed = []
    total = 0
    for name, mark in marks.items():
        total += mark
        if best_name is None or mark > marks[best_name]:
            best_name = name
        if worst_name is None or mark < marks[worst_name]:
            worst_name = name
        if mark >= 40:
            passed.append(name)
    return total / len(marks), best_name, worst_name, passed


marks = read_marks()
if marks:
    average, best, worst, passed = describe(marks)
    print(f"Average {average:.1f}")
    print(f"Highest {marks[best]} by {best}")
    print(f"Lowest {marks[worst]} by {worst}")
    print(f"{len(passed)} passed: {', '.join(passed)}")
else:
    print("Nothing to report")

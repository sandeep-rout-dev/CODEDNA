def get_input():
    data = {}
    while True:
        text = input("Name and mark: ").strip()
        if text == "":
            break
        student, score = text.rsplit(" ", 1)
        data[student] = int(score)
    return data


def summary(data):
    top, bottom = None, None
    good = []
    s = 0
    for student, score in data.items():
        s += score
        if top is None or score > data[top]:
            top = student
        if bottom is None or score < data[bottom]:
            bottom = student
        if score >= 40:
            good.append(student)
    return s / len(data), top, bottom, good


data = get_input()
if data:
    avg, top, bottom, good = summary(data)
    print(f"Average {avg:.1f}")
    print(f"Highest {data[top]} by {top}")
    print(f"Lowest {data[bottom]} by {bottom}")
    print(f"{len(good)} passed: {', '.join(good)}")
else:
    print("Nothing to report")

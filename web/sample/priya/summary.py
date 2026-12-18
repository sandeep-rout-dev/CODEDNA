import statistics


def summarise(scores):
    return {
        "average": statistics.mean(scores),
        "best": max(scores),
        "worst": min(scores),
        "passed": sum(1 for s in scores if s > 40),
    }


def main():
    scores = [int(word) for word in input().split()]
    report = summarise(scores)
    for label in ("average", "best", "worst", "passed"):
        print(f"{label}: {report[label]}")


main()

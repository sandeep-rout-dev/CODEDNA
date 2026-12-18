class Marks:
    def __init__(self, text):
        self.values = sorted(int(part) for part in text.split())

    def mean(self):
        return round(sum(self.values) / len(self.values), 2)

    def passing(self):
        return len([v for v in self.values if v > 40])


marks = Marks(input())
print("Mean mark:", marks.mean())
print("Top mark:", marks.values[-1])
print("Bottom mark:", marks.values[0])
print("Number passing:", marks.passing())

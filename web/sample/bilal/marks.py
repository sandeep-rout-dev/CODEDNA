count = int(input())
scores = []
for k in range(count):
    scores.append(int(input()))

acc = 0
ok = 0
big = scores[0]
small = scores[0]
k = 0
while k < count:
    acc += scores[k]
    if scores[k] > big:
        big = scores[k]
    if scores[k] < small:
        small = scores[k]
    if scores[k] >= 40:
        ok += 1
    k += 1

mean = acc / count
print("Average:", mean)
print("Highest:", big)
print("Lowest:", small)
print("Passed:", ok)

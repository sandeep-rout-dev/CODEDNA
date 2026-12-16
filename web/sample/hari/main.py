marks = [int(x) for x in input("Enter marks: ").split()]
average = sum(marks) / len(marks)
passed = 0
for mark in marks:
    if mark >= 40:
        passed = passed + 1
print("The average is", average)
print("The highest is", max(marks), "and the lowest is", min(marks))
print(passed, "students passed")

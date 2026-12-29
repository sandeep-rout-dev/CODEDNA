/** Example pairs for the two-program tools and the live demo. Invented code, written for this site. */
import type { Language } from "../ui/detect";

export type Example = { language: Language; text: string };

/** The same program, with every name changed. */
export const SAME: [Example, Example] = [
  { language: "python", text: `count = int(input())
marks = []
for word in input().split():
    marks.append(int(word))

highest = marks[0]
passed = 0
for m in marks:
    if m > highest:
        highest = m
    if m >= 40:
        passed += 1

print("Highest:", highest)
print("Passed:", passed)
` },
  { language: "python", text: `n = int(input())
scores = []
for part in input().split():
    scores.append(int(part))

best = scores[0]
ok = 0
for s in scores:
    if s > best:
        best = s
    if s >= 40:
        ok = ok + 1

print("Highest:", best)
print("Passed:", ok)
` },
];

/** A C++ program and its Python translation. */
export const CROSS: [Example, Example] = [
  { language: "cpp", text: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> marks(n);
    for (int i = 0; i < n; i++) cin >> marks[i];

    int highest = marks[0], passed = 0;
    for (int m : marks) {
        if (m > highest) highest = m;
        if (m >= 40) passed++;
    }
    cout << "Highest: " << highest << endl;
    cout << "Passed: " << passed << endl;
}
` },
  { language: "python", text: `n = int(input())
marks = [int(x) for x in input().split()]

best = marks[0]
ok = 0
for m in marks:
    if m > best:
        best = m
    if m >= 40:
        ok += 1

print("Highest:", best)
print("Passed:", ok)
` },
];

/** Two invented answers to one question. They share a passage, a quotation and the question's subject. */
export const ESSAYS = {
  a: `Why the monsoon matters

Every year the monsoon decides how the farms of the coast will do. The winds pick up water over the sea, rise when they reach the hills, and let it fall again as rain that fills the rivers and the tanks. When the rain is late, seeds dry in the ground and families borrow money to buy food.

My uncle grows rice near Puri. He says that he watches the ants, not the news. As the old saying goes, "a good year begins with the first cloud in June and ends with a full store".

Dams have made the farms safer, but they have not made the rain less important.`,
  b: `Rain and farming

Farming on the coast depends on one season. The winds pick up water over the warm sea, rise when they reach the hills, and let it fall again as rain that fills the rivers and the village tanks. Without it, nothing grows.

People have many sayings about it. One is "a good year begins with the first cloud in June and ends with a full store". My teacher likes that one.

Today there are weather satellites and phone alerts. They tell farmers when to sow, so fewer seeds are lost.`,
};

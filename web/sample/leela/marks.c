#include <stdio.h>
#include <limits.h>

typedef struct { int count, passed, high, low; long sum; } Stats;

static void update(Stats *s, int mark) {
    s->count++;
    s->sum += mark;
    s->passed += mark >= 40;
    s->high = mark > s->high ? mark : s->high;
    s->low = mark < s->low ? mark : s->low;
}

int main(int argc, char **argv) {
    Stats s = {0, 0, INT_MIN, INT_MAX, 0};
    FILE *f = argc > 1 ? fopen(argv[1], "r") : stdin;
    int mark;
    if (!f) { perror(argv[1]); return 1; }
    while (fscanf(f, "%d", &mark) == 1) update(&s, mark);
    if (s.count) printf("%.1f %d %d %d\n", (double) s.sum / s.count, s.high, s.low, s.passed);
    return 0;
}

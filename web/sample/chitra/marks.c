#include <stdio.h>

int main(void) {
    int marks[200];
    int count = 0;
    int mark;

    while (scanf("%d", &mark) == 1 && mark != -1) {
        if (mark < 0 || mark > 100) {
            printf("Ignoring %d\n", mark);
            continue;
        }
        marks[count] = mark;
        count++;
    }
    if (count == 0) {
        printf("No marks\n");
        return 1;
    }

    for (int i = 1; i < count; i++) {
        int key = marks[i];
        int j = i - 1;
        while (j >= 0 && marks[j] > key) {
            marks[j + 1] = marks[j];
            j--;
        }
        marks[j + 1] = key;
    }

    int sum = 0;
    int first_pass = count;
    for (int i = count - 1; i >= 0; i--) {
        sum += marks[i];
        if (marks[i] >= 40) {
            first_pass = i;
        }
    }
    printf("Average: %.2f\n", (double) sum / count);
    printf("Highest: %d\n", marks[count - 1]);
    printf("Lowest: %d\n", marks[0]);
    printf("Passed: %d\n", count - first_pass);
    return 0;
}

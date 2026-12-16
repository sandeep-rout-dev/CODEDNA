#include <iostream>
using namespace std;

int readAll(int values[]) {
    int size = 0;
    int value;
    while (cin >> value && value != -1) {
        if (value < 0 || value > 100) {
            cout << "Skipping " << value << endl;
            continue;
        }
        values[size] = value;
        size++;
    }
    return size;
}

void arrange(int values[], int size) {
    for (int p = 1; p < size; p++) {
        int current = values[p];
        int q = p - 1;
        while (q >= 0 && values[q] > current) {
            values[q + 1] = values[q];
            q--;
        }
        values[q + 1] = current;
    }
}

int main() {
    int values[200];
    int size = readAll(values);
    if (size == 0) {
        cout << "Nothing entered" << endl;
        return 1;
    }
    arrange(values, size);

    int total = 0;
    int border = size;
    for (int p = size - 1; p >= 0; p--) {
        total += values[p];
        if (values[p] >= 40) {
            border = p;
        }
    }
    cout << "Average: " << (double) total / size << endl;
    cout << "Highest: " << values[size - 1] << endl;
    cout << "Lowest: " << values[0] << endl;
    cout << "Passed: " << size - border << endl;
    return 0;
}

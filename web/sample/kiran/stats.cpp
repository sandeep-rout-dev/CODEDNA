#include <algorithm>
#include <iostream>
#include <iterator>
#include <numeric>
#include <vector>

struct Summary {
    double average;
    int highest, lowest, passed;
};

Summary summarise(std::vector<int> marks) {
    std::sort(marks.begin(), marks.end());
    auto limit = std::lower_bound(marks.begin(), marks.end(), 40);
    return {std::accumulate(marks.begin(), marks.end(), 0.0) / marks.size(),
            marks.back(), marks.front(), static_cast<int>(marks.end() - limit)};
}

int main() {
    std::vector<int> marks{std::istream_iterator<int>(std::cin), {}};
    if (marks.empty()) return 1;
    Summary s = summarise(marks);
    std::cout << s.average << ' ' << s.highest << ' ' << s.lowest << ' ' << s.passed << '\n';
}

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Scanner;

public class Report {
    private final List<Integer> marks = new ArrayList<>();

    void add(int mark) {
        marks.add(mark);
    }

    double average() {
        double sum = 0;
        for (int mark : marks) {
            sum += mark;
        }
        return marks.isEmpty() ? 0 : sum / marks.size();
    }

    long passed(int limit) {
        long count = 0;
        for (int mark : marks) {
            if (mark >= limit) count++;
        }
        return count;
    }

    public static void main(String[] args) {
        Report report = new Report();
        Scanner scanner = new Scanner(System.in);
        while (scanner.hasNextInt()) {
            report.add(scanner.nextInt());
        }
        System.out.printf("Average: %.2f%n", report.average());
        System.out.println("Highest: " + Collections.max(report.marks));
        System.out.println("Lowest: " + Collections.min(report.marks));
        System.out.println("Passed: " + report.passed(40));
    }
}

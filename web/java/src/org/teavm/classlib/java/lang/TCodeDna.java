package org.teavm.classlib.java.lang;

import java.nio.charset.StandardCharsets;
import java.util.NoSuchElementException;

/** What the Code Tester and a program in the browser say to each other: see src/tester/java/runner.js. */
public final class TCodeDna {
    private TCodeDna() {
    }

    /** What the program will read from System.in. */
    public static void give(String input) {
        TConsoleInputStream.give(input.getBytes(StandardCharsets.UTF_8));
    }

    /** Something this place can't do. It ends the program, and never counts as the student's mistake. */
    public static RuntimeException cannot(String what) {
        System.err.print("\n\u0003" + what + "\n");
        System.exit(0);
        return new RuntimeException(what);
    }

    /** Set by a Scanner that is asked for more than there is. */
    public static boolean wanted;

    /** What ended the main method. */
    public static void crashed(Throwable error) {
        String message = error.getMessage();
        boolean atEnd = wanted && error.getClass() == NoSuchElementException.class;
        System.out.flush();
        System.err.print("\n" + (atEnd ? "\u0005" : "\u0001") + error.getClass().getName()
                + (message == null ? "" : ": " + message) + "\n");
    }

    /** The main method is over. Threads may still go on. */
    public static void ended() {
        System.out.flush();
        System.err.print("\n\u0004\n");
    }
}

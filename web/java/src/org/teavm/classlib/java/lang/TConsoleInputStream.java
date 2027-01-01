package org.teavm.classlib.java.lang;
import org.teavm.classlib.java.io.TInputStream;
/** System.in: what the website gives the program, and then the end. */
public class TConsoleInputStream extends TInputStream {
    static byte[] data = new byte[0];
    static int at;
    @Override public int read() { return at < data.length ? data[at++] & 255 : -1; }
    @Override public int read(byte[] to, int from, int count) {
        if (count == 0) return 0;
        if (at >= data.length) return -1;
        int n = Math.min(count, data.length - at);
        System.arraycopy(data, at, to, from, n);
        at += n;
        return n;
    }
    @Override public int available() { return data.length - at; }
    public static void give(byte[] bytes) { data = bytes; at = 0; }
}

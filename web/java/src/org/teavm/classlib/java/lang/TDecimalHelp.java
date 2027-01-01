package org.teavm.classlib.java.lang;

/** What Java's own code for writing decimals expects around it: see build.sh, which brings that code here. */
final class TDecimalHelp {
    static long multiplyHigh(long a, long b) {
        long al = a & 0xFFFFFFFFL;
        long ah = a >> 32;
        long bl = b & 0xFFFFFFFFL;
        long bh = b >> 32;
        long middle = ah * bl + (al * bl >>> 32);
        long other = (middle & 0xFFFFFFFFL) + al * bh;
        return ah * bh + (middle >> 32) + (other >> 32);
    }

    static String text(byte[] str, int size) {
        char[] chars = new char[size];
        for (int i = 0; i < size; ++i) {
            chars[i] = (char) str[i];
        }
        return new String(chars);
    }

    static void copy(String s, byte[] str, int index) {
        for (int i = 0; i < s.length(); ++i) {
            str[index + i] = (byte) s.charAt(i);
        }
    }

    // never used: only for strings in another encoding, and for formatting
    void uncheckedPutCharUTF16(byte[] str, int index, int c) {
        throw new IllegalStateException();
    }

    char uncheckedGetUTF16Char(byte[] str, int index) {
        throw new IllegalStateException();
    }

    void set(long f, int e, int n) {
        throw new IllegalStateException();
    }
}

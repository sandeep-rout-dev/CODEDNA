package org.teavm.classlib.java.util;

import java.io.Closeable;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The part of java.util.Scanner that courses use. It reads everything when it is made. */
public final class TScanner implements Iterator<String>, Closeable {
    /** Several scanners on one stream go on where the last one stopped, as they do at a keyboard. */
    private static final class Text {
        InputStream from;
        String text = "";
        int at;
    }

    private static Text last;
    private final Text in;
    private Pattern delimiter; // null for white space, which needs no pattern
    private boolean closed;

    public TScanner(InputStream stream) {
        if (last == null || last.from != stream) {
            last = new Text();
            last.from = stream;
            try {
                last.text = new String(stream.readAllBytes(), StandardCharsets.UTF_8);
            } catch (IOException e) {
                last.text = "";
            }
        }
        in = last;
    }

    public TScanner(String text) {
        in = new Text();
        in.text = text;
    }

    public TScanner useDelimiter(String pattern) {
        return useDelimiter(Pattern.compile(pattern));
    }

    public TScanner useDelimiter(Pattern pattern) {
        delimiter = pattern;
        return this;
    }

    public TScanner useLocale(Locale locale) {
        return this;
    }

    private void open() {
        if (closed) {
            throw new IllegalStateException("Scanner closed");
        }
    }

    private int start() {
        open();
        int i = in.at;
        if (delimiter != null) {
            Matcher matcher = delimiter.matcher(in.text).region(i, in.text.length());
            return matcher.lookingAt() ? matcher.end() : i;
        }
        while (i < in.text.length() && Character.isWhitespace(in.text.charAt(i))) {
            i++;
        }
        return i;
    }

    private String peek() {
        int from = start();
        int to = from;
        if (from >= in.text.length()) {
            return null;
        }
        if (delimiter != null) {
            Matcher matcher = delimiter.matcher(in.text);
            to = in.text.length();
            for (int i = from; i <= in.text.length() && matcher.find(i); i = matcher.end() + 1) {
                if (matcher.end() > matcher.start()) {
                    to = matcher.start();
                    break;
                }
                if (matcher.start() > from) { // an empty delimiter gives one character at a time
                    to = matcher.start();
                    break;
                }
            }
        } else {
            while (to < in.text.length() && !Character.isWhitespace(in.text.charAt(to))) {
                to++;
            }
        }
        return in.text.substring(from, to);
    }

    private String needed() {
        String token = peek();
        if (token == null) {
            org.teavm.classlib.java.lang.TCodeDna.wanted |= in.from != null;
            throw new NoSuchElementException();
        }
        return token;
    }

    private void take(String token) {
        in.at = start() + token.length();
    }

    @Override
    public boolean hasNext() {
        return peek() != null;
    }

    @Override
    public String next() {
        String token = needed();
        take(token);
        return token;
    }

    public boolean hasNextLine() {
        open();
        return in.at < in.text.length();
    }

    public String nextLine() {
        open();
        int from = in.at;
        String t = in.text;
        if (from >= t.length()) {
            org.teavm.classlib.java.lang.TCodeDna.wanted |= in.from != null;
            throw new NoSuchElementException("No line found");
        }
        int end = from;
        while (end < t.length() && "\n\r\u2028\u2029\u0085".indexOf(t.charAt(end)) < 0) {
            end++;
        }
        in.at = end == t.length() ? end : t.startsWith("\r\n", end) ? end + 2 : end + 1;
        return t.substring(from, end);
    }

    /** The token without the commas between thousands, or null if it isn't a number. */
    private static String number(String token, boolean decimal) {
        if (token == null) {
            return null;
        }
        int i = token.startsWith("-") || token.startsWith("+") ? 1 : 0;
        if (decimal && (token.startsWith("NaN", i) || token.startsWith("Infinity", i))) {
            return token.length() - i == (token.charAt(i) == 'N' ? 3 : 8) ? token : null;
        }
        StringBuilder plain = new StringBuilder(token.startsWith("-") ? "-" : "");
        int digits = 0;
        int sinceComma = -1;
        for (; i < token.length(); i++) {
            char c = token.charAt(i);
            if (c >= '0' && c <= '9') {
                plain.append(c);
                digits++;
                if (sinceComma >= 0) {
                    sinceComma++;
                }
            } else if (c == ',' && digits > 0 && (sinceComma == 3 || sinceComma < 0 && digits <= 3)) {
                sinceComma = 0;
            } else {
                break;
            }
        }
        if (sinceComma >= 0 && sinceComma != 3) {
            return null;
        }
        if (decimal && i < token.length() && token.charAt(i) == '.') {
            plain.append('.');
            for (i++; i < token.length() && token.charAt(i) >= '0' && token.charAt(i) <= '9'; i++) {
                plain.append(token.charAt(i));
                digits++;
            }
        }
        if (digits == 0) {
            return null;
        }
        if (decimal && i < token.length() && (token.charAt(i) == 'e' || token.charAt(i) == 'E')) {
            int from = i++;
            if (i < token.length() && (token.charAt(i) == '-' || token.charAt(i) == '+')) {
                i++;
            }
            int first = i;
            while (i < token.length() && token.charAt(i) >= '0' && token.charAt(i) <= '9') {
                i++;
            }
            if (i == first) {
                return null;
            }
            plain.append(token, from, i);
        }
        return i == token.length() ? plain.toString() : null;
    }

    private interface Reader<T> {
        T read(String token);
    }

    private <T> boolean has(Reader<T> reader, boolean decimal) {
        String token = number(peek(), decimal);
        if (token == null) {
            return false;
        }
        try {
            reader.read(token);
            return true;
        } catch (NumberFormatException e) {
            return false;
        }
    }

    private <T> T read(Reader<T> reader, boolean decimal) {
        String token = needed();
        String plain = number(token, decimal);
        if (plain == null) {
            throw new TInputMismatchException();
        }
        try {
            T value = reader.read(plain);
            take(token);
            return value;
        } catch (NumberFormatException e) {
            throw new TInputMismatchException(e.getMessage());
        }
    }

    public boolean hasNextInt() {
        return has(Integer::parseInt, false);
    }

    public int nextInt() {
        return read(Integer::parseInt, false);
    }

    public boolean hasNextLong() {
        return has(Long::parseLong, false);
    }

    public long nextLong() {
        return read(Long::parseLong, false);
    }

    public boolean hasNextShort() {
        return has(Short::parseShort, false);
    }

    public short nextShort() {
        return read(Short::parseShort, false);
    }

    public boolean hasNextByte() {
        return has(Byte::parseByte, false);
    }

    public byte nextByte() {
        return read(Byte::parseByte, false);
    }

    public boolean hasNextDouble() {
        return has(Double::parseDouble, true);
    }

    public double nextDouble() {
        return read(Double::parseDouble, true);
    }

    public boolean hasNextFloat() {
        return has(Float::parseFloat, true);
    }

    public float nextFloat() {
        return read(Float::parseFloat, true);
    }

    public boolean hasNextBigInteger() {
        return has(BigInteger::new, false);
    }

    public BigInteger nextBigInteger() {
        return read(BigInteger::new, false);
    }

    public boolean hasNextBigDecimal() {
        return has(BigDecimal::new, true);
    }

    public BigDecimal nextBigDecimal() {
        return read(BigDecimal::new, true);
    }

    public boolean hasNextBoolean() {
        String token = peek();
        return token != null && (token.equalsIgnoreCase("true") || token.equalsIgnoreCase("false"));
    }

    public boolean nextBoolean() {
        String token = needed();
        if (!hasNextBoolean()) {
            throw new TInputMismatchException();
        }
        take(token);
        return token.equalsIgnoreCase("true");
    }

    @Override
    public void close() {
        closed = true;
    }
}

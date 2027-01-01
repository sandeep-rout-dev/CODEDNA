package org.teavm.classlib.java.util;
import org.teavm.classlib.java.io.TSerializable;
import org.teavm.classlib.java.lang.TObject;
import org.teavm.classlib.java.util.random.TRandomGenerator;
/** The sequence that Java's own documentation fixes for java.util.Random. */
public class TRandom extends TObject implements TRandomGenerator, TSerializable {
    private double storedGaussian;
    private boolean haveStoredGaussian;
    private long seed;
    public TRandom() { this((long) (Math.random() * 9007199254740991.0)); }
    public TRandom(long seed) { setSeed(seed); }
    public void setSeed(long value) { seed = (value ^ 0x5DEECE66DL) & ((1L << 48) - 1); haveStoredGaussian = false; }
    protected int next(int bits) { seed = (seed * 0x5DEECE66DL + 0xBL) & ((1L << 48) - 1); return (int) (seed >>> (48 - bits)); }
    public int nextInt() { return next(32); }
    public int nextInt(int n) {
        if (n <= 0) throw new IllegalArgumentException("bound must be positive");
        if ((n & -n) == n) return (int) ((n * (long) next(31)) >> 31);
        int bits, val;
        do { bits = next(31); val = bits % n; } while (bits - val + (n - 1) < 0);
        return val;
    }
    public long nextLong() { return ((long) next(32) << 32) + next(32); }
    public boolean nextBoolean() { return next(1) != 0; }
    public float nextFloat() { return next(24) / (float) (1 << 24); }
    public double nextDouble() { return (((long) next(26) << 27) + next(27)) * 0x1.0p-53; }
    public double nextGaussian() {
        if (haveStoredGaussian) { haveStoredGaussian = false; return storedGaussian; }
        double a, b, s;
        do { a = 2 * nextDouble() - 1; b = 2 * nextDouble() - 1; s = a * a + b * b; } while (s >= 1 || s == 0);
        double m = StrictMath.sqrt(-2 * StrictMath.log(s) / s);
        storedGaussian = b * m; haveStoredGaussian = true; return a * m;
    }
}

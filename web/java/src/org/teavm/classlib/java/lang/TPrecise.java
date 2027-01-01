package org.teavm.classlib.java.lang;

/**
 * sin, cos, tan, exp, log, log10, pow and cbrt with about twice the digits, rounded at the end. Java on a normal
 * computer is almost always right to the last digit, and browsers differ from each other, so this is the closest.
 * A number is h + l, where l is the part that h has no room for. Results come back in those two fields.
 */
final class TPrecise {
    private static final double LN2 = 0.6931471805599453;
    private static final double LN2_LOW = 2.3190468138462996e-17;
    private static final double LN10 = 2.302585092994046;
    private static final double LN10_LOW = -2.1707562233822494e-16;
    private static double h;
    private static double l;

    private TPrecise() {
    }

    private static void quick(double a, double b) { // |a| >= |b|
        h = a + b;
        l = b - (h - a);
    }

    private static void add(double ah, double al, double bh, double bl) {
        double s = ah + bh;
        double v = s - ah;
        double e = (ah - (s - v)) + (bh - v);
        double t = al + bl;
        double w = t - al;
        double f = (al - (t - w)) + (bl - w);
        quick(s, e + t);
        quick(h, l + f);
    }

    private static double lost(double a, double b, double product) {
        double t = 134217729.0 * a;
        double ah = t - (t - a);
        double al = a - ah;
        t = 134217729.0 * b;
        double bh = t - (t - b);
        double bl = b - bh;
        return ((ah * bh - product) + ah * bl + al * bh) + al * bl;
    }

    private static void multiply(double ah, double al, double bh, double bl) {
        double p = ah * bh;
        quick(p, lost(ah, bh, p) + (ah * bl + al * bh));
    }

    private static void divide(double ah, double al, double bh, double bl) {
        double q = ah / bh;
        multiply(bh, bl, q, 0);
        add(ah, al, -h, -l);
        double r = h / bh;
        multiply(bh, bl, r, 0);
        double rh = h;
        double rl = l;
        multiply(bh, bl, q, 0);
        add(ah, al, -h, -l);
        add(h, l, -rh, -rl);
        double s = h / bh;
        quick(q, r);
        add(h, l, s, 0);
    }

    /** e to the power of a + b, for results in the normal range. */
    private static void power(double a, double b) {
        double k = TMath.rint(a / LN2);
        multiply(LN2, LN2_LOW, k, 0);
        add(a, b, -h, -l);
        double rh = h / 256;
        double rl = l / 256;
        double sh = 1;
        double sl = 0;
        double th = 1;
        double tl = 0;
        for (int n = 1; n <= 12; ++n) {
            multiply(th, tl, rh, rl);
            divide(h, l, n, 0);
            th = h;
            tl = l;
            add(sh, sl, th, tl);
            sh = h;
            sl = l;
        }
        for (int i = 0; i < 8; ++i) {
            multiply(sh, sl, sh, sl);
            sh = h;
            sl = l;
        }
        // in two steps, because 2^1024 is too large
        int half = (int) k / 2;
        double first = Double.longBitsToDouble((long) (half + 1023) << 52);
        double second = Double.longBitsToDouble((long) ((int) k - half + 1023) << 52);
        h = sh * first * second;
        l = sl * first * second;
    }

    private static void logarithm(double x) {
        double guess = TFdLibm.Log.compute(x);
        double scale = 1;
        if (x < 1e-290) { // so that the reciprocal stays in range
            x *= 0x1p100;
            scale = 0;
        }
        double start = scale == 1 ? guess : guess + 100 * LN2;
        power(-start / 2, 0);
        double eh = h;
        double el = l;
        multiply(eh, el, x, 0);
        multiply(h, l, eh, el);
        add(h, l, -1, 0);
        double d = h;
        double e = l; // ln(1 + d) = d - d*d/2
        add(d, e, -d * d / 2, 0);
        add(start, 0, h, l);
        if (scale == 0) {
            double a = h;
            double b = l;
            multiply(LN2, LN2_LOW, 100, 0);
            add(a, b, -h, -l);
        }
    }

    private static boolean plain(double result) {
        double size = TMath.abs(result);
        return size > 1e-290 && size < 1e300;
    }

    static double exp(double x) {
        double near = TFdLibm.Exp.compute(x);
        if (!plain(near) || x == 0) {
            return near;
        }
        power(x, 0);
        return h + l;
    }

    static double log(double x) {
        if (!(x > 0) || x == 1 || x > 1e300 || x < 1e-300) {
            return TFdLibm.Log.compute(x);
        }
        logarithm(x);
        return h + l;
    }

    static double log10(double x) {
        if (!(x > 0) || x == 1 || x > 1e300 || x < 1e-300) {
            return TFdLibm.Log10.compute(x);
        }
        logarithm(x);
        divide(h, l, LN10, LN10_LOW);
        return h + l;
    }

    static double pow(double x, double y) {
        double near = TFdLibm.Pow.compute(x, y);
        double size = TMath.abs(x);
        if (!plain(near) || size == 1 || y == 0 || y == 1 || size > 1e300 || size < 1e-300) {
            return near;
        }
        logarithm(size);
        multiply(h, l, y, 0);
        power(h, l);
        double result = h + l;
        return near < 0 ? -result : result;
    }

    static double cbrt(double x) {
        double near = TFdLibm.Cbrt.compute(x);
        if (!plain(x)) {
            return near;
        }
        multiply(near, 0, near, 0);
        multiply(h, l, near, 0);
        add(h, l, -x, 0);
        return near - h / (3 * near * near);
    }

    private static final double[] REDUCED = new double[2];

    /** The sine of r + s, which is small. */
    private static void sine(double r, double s) {
        multiply(r, s, r, s);
        double qh = -h;
        double ql = -l;
        series(r, s, qh, ql, 2);
    }

    private static void cosine(double r, double s) {
        multiply(r, s, r, s);
        double qh = -h;
        double ql = -l;
        series(1, 0, qh, ql, 1);
    }

    private static void series(double th, double tl, double qh, double ql, int n) {
        double sh = th;
        double sl = tl;
        for (int i = 0; i < 14; ++i, n += 2) {
            multiply(th, tl, qh, ql);
            divide(h, l, n * (n + 1), 0);
            th = h;
            tl = l;
            add(sh, sl, th, tl);
            sh = h;
            sl = l;
        }
        h = sh;
        l = sl;
    }

    /** Leaves x without its multiples of a quarter turn in REDUCED, and says which quarter it was. */
    private static int quarter(double x) {
        if (TMath.abs(x) <= 0.7853981633974483) {
            REDUCED[0] = x;
            REDUCED[1] = 0;
            return 0;
        }
        return TFdLibm.RemPio2.__ieee754_rem_pio2(x, REDUCED) & 3;
    }

    private static boolean tiny(double x) {
        return !(TMath.abs(x) > 1e-8) || !(TMath.abs(x) < Double.POSITIVE_INFINITY);
    }

    static double sin(double x) {
        if (tiny(x)) {
            return TFdLibm.Sin.compute(x);
        }
        int quarter = quarter(x);
        if ((quarter & 1) == 0) {
            sine(REDUCED[0], REDUCED[1]);
        } else {
            cosine(REDUCED[0], REDUCED[1]);
        }
        return quarter < 2 ? h + l : -(h + l);
    }

    static double cos(double x) {
        if (tiny(x)) {
            return TFdLibm.Cos.compute(x);
        }
        int quarter = quarter(x);
        if ((quarter & 1) == 0) {
            cosine(REDUCED[0], REDUCED[1]);
        } else {
            sine(REDUCED[0], REDUCED[1]);
        }
        return quarter == 0 || quarter == 3 ? h + l : -(h + l);
    }

    static double tan(double x) {
        if (tiny(x)) {
            return TFdLibm.Tan.compute(x);
        }
        int quarter = quarter(x);
        sine(REDUCED[0], REDUCED[1]);
        double sh = h;
        double sl = l;
        cosine(REDUCED[0], REDUCED[1]);
        if ((quarter & 1) == 0) {
            divide(sh, sl, h, l);
        } else {
            divide(-h, -l, sh, sl);
        }
        return h + l;
    }
}

package com.ruzic.stock.risk;

/** The few sums of vectors and matrices the risk needs. */
public final class Linear {
    private Linear() {
    }

    public static double[] multiply(double[][] matrix, double[] vector) {
        double[] out = new double[vector.length];
        for (int i = 0; i < vector.length; i++) out[i] = dot(matrix[i], vector);
        return out;
    }

    public static double dot(double[] a, double[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) s += a[i] * b[i];
        return s;
    }

    public static double sum(double[] values) {
        double s = 0;
        for (double v : values) s += v;
        return s;
    }

    public static double round(double value) {
        return Math.round(value * 100) / 100.0;
    }
}

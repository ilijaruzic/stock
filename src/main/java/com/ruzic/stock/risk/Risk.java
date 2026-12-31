package com.ruzic.stock.risk;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;

import com.ruzic.stock.market.Market;
import com.ruzic.stock.market.Quote;

/**
 * A portfolio's risk, worked out from the last ten minutes of its stocks' prices. Each price step
 * stands for a minute of trading, so a day is 390 of them and a year 252 days; volatility and value
 * at risk come from how the stocks' returns vary and move together (their covariance).
 */
@Service
public class Risk {
    public static final double CAPITAL = 100_000;
    public static final double MINUTES_A_DAY = 390;
    public static final double DAYS_A_YEAR = 252;
    /** Nineteen days in twenty: the 95th percentile of the normal distribution. */
    public static final double Z95 = 1.6448536269514722;

    private final Market market;

    public Risk(Market market) {
        this.market = market;
    }

    public RiskReport of(Portfolio portfolio, boolean withSeries) {
        Snapshot snap = Snapshot.of(market, portfolio);
        int n = snap.tickers.size();
        double daily = snap.dailySigma(snap.weights);
        double yearly = daily * Math.sqrt(DAYS_A_YEAR);
        double valueAtRisk = Z95 * daily * snap.value;
        double[] shares = snap.riskShares(snap.weights);
        List<RiskReport.Holding> holdings = new ArrayList<>(n);
        for (int i = 0; i < n; i++) {
            Quote last = snap.prices.get(i).get(snap.length - 1);
            holdings.add(new RiskReport.Holding(snap.tickers.get(i), round(snap.weights[i] * 100), round(snap.now[i]),
                    round(last.changePercent()), round(shares[i])));
        }
        Instant time = snap.prices.get(0).get(snap.length - 1).time();
        List<RiskReport.Point> series = withSeries ? series(snap.prices.get(0), snap.values) : null;
        double value = snap.value;
        return new RiskReport(time, round(value), round(value - CAPITAL), round((value - CAPITAL) / CAPITAL * 100),
                round(yearly * 100), round(valueAtRisk), round(valueAtRisk / value * 100),
                round(maxDrawdown(snap.values) * 100), round(drawdownNow(snap.values) * 100),
                holdings, new RiskReport.Correlation(snap.tickers, correlation(snap.covariance, n)), series);
    }

    /** The covariance of the stocks' minute returns (their log returns), each pair. */
    static double[][] covariance(List<List<Quote>> prices, int n, int length) {
        int steps = length - 1;
        double[][] returns = new double[n][Math.max(steps, 0)];
        double[] mean = new double[n];
        for (int i = 0; i < n; i++) {
            for (int t = 1; t < length; t++) {
                returns[i][t - 1] = Math.log(prices.get(i).get(t).price() / prices.get(i).get(t - 1).price());
                mean[i] += returns[i][t - 1];
            }
            mean[i] /= Math.max(steps, 1);
        }
        double[][] covariance = new double[n][n];
        if (steps < 2) return covariance;
        for (int i = 0; i < n; i++) {
            for (int j = i; j < n; j++) {
                double s = 0;
                for (int t = 0; t < steps; t++) s += (returns[i][t] - mean[i]) * (returns[j][t] - mean[j]);
                covariance[i][j] = covariance[j][i] = s / (steps - 1);
            }
        }
        return covariance;
    }

    static double[][] correlation(double[][] covariance, int n) {
        double[][] correlation = new double[n][n];
        for (int i = 0; i < n; i++) {
            for (int j = 0; j < n; j++) {
                double scale = Math.sqrt(covariance[i][i] * covariance[j][j]);
                correlation[i][j] = i == j ? 1 : scale > 0 ? Math.round(covariance[i][j] / scale * 100) / 100.0 : 0;
            }
        }
        return correlation;
    }

    /** The deepest fall from a peak to a later low, as a fraction of the peak. */
    static double maxDrawdown(double[] values) {
        double peak = 0;
        double deepest = 0;
        for (double v : values) {
            peak = Math.max(peak, v);
            if (peak > 0) deepest = Math.max(deepest, (peak - v) / peak);
        }
        return deepest;
    }

    /** How far the value is now below its highest in the window, as a fraction of that. */
    static double drawdownNow(double[] values) {
        double peak = 0;
        for (double v : values) peak = Math.max(peak, v);
        return peak > 0 ? (peak - values[values.length - 1]) / peak : 0;
    }

    private static List<RiskReport.Point> series(List<Quote> times, double[] values) {
        List<RiskReport.Point> points = new ArrayList<>(values.length);
        for (int t = 0; t < values.length; t++) points.add(new RiskReport.Point(times.get(t).time(), round(values[t])));
        return points;
    }

    private static double round(double value) {
        return Linear.round(value);
    }
}

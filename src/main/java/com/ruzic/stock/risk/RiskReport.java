package com.ruzic.stock.risk;

import java.time.Instant;
import java.util.List;

/**
 * A portfolio's risk at a moment, for $100,000 put in at the day's open:
 * value and profit since then; volatility, yearly, in percent; value at risk, the most it should
 * lose in a day nineteen days in twenty, in dollars and percent; the deepest fall from a peak in
 * the last ten minutes and the fall from the peak now, in percent; each holding's part in it all;
 * how the holdings move together; and, when asked for, the value over the last ten minutes.
 */
public record RiskReport(
        Instant time,
        double value,
        double profit,
        double profitPercent,
        double volatility,
        double valueAtRisk,
        double valueAtRiskPercent,
        double maxDrawdown,
        double drawdown,
        List<Holding> holdings,
        Correlation correlation,
        List<Point> series) {

    /** A holding: its weight now, its value, its profit since the open, and its share of the risk, in percent. */
    public record Holding(String ticker, double weight, double value, double profitPercent, double riskShare) {
    }

    /** How each pair of holdings moves together, from -1 (opposite) to 1 (as one). */
    public record Correlation(List<String> tickers, double[][] matrix) {
    }

    public record Point(Instant time, double value) {
    }
}

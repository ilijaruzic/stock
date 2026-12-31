package com.ruzic.stock.risk;

import java.util.ArrayList;
import java.util.List;

import com.ruzic.stock.market.Market;
import com.ruzic.stock.market.Quote;

/**
 * A portfolio against the market's last ten minutes: the shares bought with $100,000 at the open,
 * what each holding is worth now and its weight, the portfolio's value at every minute, and the
 * covariance of the holdings' minute returns. Each report about the portfolio starts from one.
 */
public final class Snapshot {
    public final List<String> tickers;
    public final List<String> sectors;
    public final List<List<Quote>> prices;
    public final int length;
    public final double[] shares;
    public final double[] now;
    public final double[] weights;
    public final double[] values;
    public final double value;
    public final double[][] covariance;

    private Snapshot(List<String> tickers, List<String> sectors, List<List<Quote>> prices, int length, double[] shares) {
        int n = tickers.size();
        this.tickers = tickers;
        this.sectors = sectors;
        this.prices = prices;
        this.length = length;
        this.shares = shares;
        this.now = new double[n];
        for (int i = 0; i < n; i++) now[i] = shares[i] * prices.get(i).get(length - 1).price();
        this.value = Linear.sum(now);
        this.weights = new double[n];
        for (int i = 0; i < n; i++) weights[i] = now[i] / value;
        this.values = new double[length];
        for (int t = 0; t < length; t++) {
            for (int i = 0; i < n; i++) values[t] += shares[i] * prices.get(i).get(t).price();
        }
        this.covariance = Risk.covariance(prices, n, length);
    }

    public static Snapshot of(Market market, Portfolio portfolio) {
        List<String> tickers = new ArrayList<>(portfolio.weights().keySet());
        List<String> sectors = new ArrayList<>(tickers.size());
        for (String ticker : tickers) {
            sectors.add(market.stock(ticker).orElseThrow(() -> new UnknownStock(ticker)).sector());
        }
        int n = tickers.size();
        List<List<Quote>> prices = new ArrayList<>(n);
        for (String ticker : tickers) prices.add(market.history(ticker));
        int length = prices.stream().mapToInt(List::size).min().orElse(0);
        for (int i = 0; i < n; i++) prices.set(i, prices.get(i).subList(prices.get(i).size() - length, prices.get(i).size()));
        double[] shares = new double[n];
        for (int i = 0; i < n; i++) {
            shares[i] = portfolio.weights().get(tickers.get(i)) * Risk.CAPITAL / prices.get(i).get(length - 1).open();
        }
        return new Snapshot(tickers, sectors, prices, length, shares);
    }

    /** The portfolio's daily standard deviation, as a share of its value, for the given weights. */
    public double dailySigma(double[] weights) {
        double variance = Linear.dot(weights, Linear.multiply(covariance, weights));
        return Math.sqrt(Math.max(variance, 0) * Risk.MINUTES_A_DAY);
    }

    /** Each holding's share of the risk, in percent, for the given weights. */
    public double[] riskShares(double[] weights) {
        double[] marginal = Linear.multiply(covariance, weights);
        double variance = Linear.dot(weights, marginal);
        double[] shares = new double[weights.length];
        for (int i = 0; i < weights.length; i++) shares[i] = variance > 0 ? weights[i] * marginal[i] / variance * 100 : 0;
        return shares;
    }
}

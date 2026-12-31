package com.ruzic.stock.market;

import java.util.random.RandomGenerator;

/**
 * The next price of a stock, by geometric Brownian motion: each step moves the price by its drift
 * and a random swing in proportion to its volatility, so it never falls to zero or below. The
 * swing is made of three parts: one the whole market shares, one its sector shares, and one its
 * own, so stocks move together the way real ones do, those in a sector most of all. A step is one
 * minute of trading, so a session's worth of movement plays out in minutes on the page.
 */
final class RandomWalk {
    /** One minute of a trading year: 252 days of 390 minutes. */
    static final double STEP = 1.0 / (252 * 390);
    /** How much of a stock's swing the market shares, and how much its sector. */
    static final double MARKET = 0.45;
    static final double SECTOR = 0.55;
    private static final double OWN = Math.sqrt(1 - MARKET * MARKET - SECTOR * SECTOR);

    private final RandomGenerator random;

    RandomWalk(RandomGenerator random) {
        this.random = random;
    }

    /** A draw for the market's or a sector's part of a step, shared by the stocks that move with it. */
    double shared() {
        return random.nextGaussian();
    }

    double next(double price, Stock stock, double market, double sector, double shock) {
        double sigma = stock.volatility();
        double swing = MARKET * market + SECTOR * sector + OWN * random.nextGaussian();
        double trend = (stock.drift() - sigma * sigma / 2) * STEP;
        return price * Math.exp(trend + sigma * Math.sqrt(STEP) * swing + shock);
    }
}

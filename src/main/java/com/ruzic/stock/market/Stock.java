package com.ruzic.stock.market;

/**
 * A listed company, made up: its ticker, name and sector, the price it opens at, and how its price
 * tends to move: its drift (the yearly trend) and its volatility (how far it swings), both yearly.
 */
public record Stock(String ticker, String name, String sector, double open, double drift, double volatility) {
}

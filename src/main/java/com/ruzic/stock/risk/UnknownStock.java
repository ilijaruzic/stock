package com.ruzic.stock.risk;

/** A portfolio named a stock the market does not list. */
public class UnknownStock extends RuntimeException {
    public UnknownStock(String ticker) {
        super("No stock " + ticker);
    }
}

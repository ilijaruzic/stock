package com.ruzic.stock.web;

import com.ruzic.stock.market.Quote;
import com.ruzic.stock.market.Stock;

/** A stock as the page lists it: who it is and where its price stands. */
public record StockView(String ticker, String name, String sector, Quote quote) {
    static StockView of(Stock stock, Quote quote) {
        return new StockView(stock.ticker(), stock.name(), stock.sector(), quote);
    }
}

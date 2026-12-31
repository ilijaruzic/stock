package com.ruzic.stock.market;

import java.time.Instant;

import com.fasterxml.jackson.annotation.JsonProperty;

/** A stock's price at a moment, with how far it has moved since the market opened. */
public record Quote(String ticker, double price, double open, Instant time) {
    @JsonProperty
    public double change() {
        return Math.round((price - open) * 100) / 100.0;
    }

    @JsonProperty
    public double changePercent() {
        return open == 0 ? 0 : Math.round((price - open) / open * 10000) / 100.0;
    }
}

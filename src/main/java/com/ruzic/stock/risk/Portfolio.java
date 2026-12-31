package com.ruzic.stock.risk;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * What a portfolio holds: each stock's share of it, together one. It is written in a request as
 * TICKER:WEIGHT pairs, such as VOXL:40,PINE:60, the weights in any unit, since they are scaled to one.
 */
public record Portfolio(Map<String, Double> weights) {
    public static final int MOST = 12;

    public Portfolio {
        weights = Map.copyOf(weights);
    }

    public static Portfolio parse(String text) {
        if (text == null || text.isBlank()) throw new IllegalArgumentException("A portfolio needs at least one stock");
        Map<String, Double> raw = new LinkedHashMap<>();
        for (String pair : text.split(",")) {
            String[] parts = pair.trim().split(":");
            if (parts.length != 2) throw new IllegalArgumentException("Not TICKER:WEIGHT: " + pair);
            double weight;
            try {
                weight = Double.parseDouble(parts[1]);
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("Not a weight: " + parts[1]);
            }
            if (!(weight > 0) || Double.isInfinite(weight)) throw new IllegalArgumentException("A weight must be above zero: " + pair);
            raw.merge(parts[0].trim().toUpperCase(), weight, Double::sum);
        }
        if (raw.size() > MOST) throw new IllegalArgumentException("At most " + MOST + " stocks");
        double total = raw.values().stream().mapToDouble(Double::doubleValue).sum();
        Map<String, Double> scaled = new LinkedHashMap<>();
        raw.forEach((ticker, weight) -> scaled.put(ticker, weight / total));
        return new Portfolio(scaled);
    }
}

package com.ruzic.stock.market;

import java.util.List;
import java.util.Map;
import java.util.random.RandomGenerator;

/** What the news says when a sector moves: a line for a rise and one for a fall, for each sector. */
final class Headlines {
    private static final Map<String, List<String>> UP = Map.of(
            "Technology", List.of("Chip supply eases; technology rallies", "Cloud spending beats forecasts"),
            "Energy", List.of("Oil jumps on supply cuts", "Grid deal lifts energy names"),
            "Industrials", List.of("Freight volumes rebound", "Factory orders surprise to the upside"),
            "Consumer", List.of("Retail sales beat expectations", "Food prices ease, margins widen"),
            "Health care", List.of("Trial results lift biotech", "Regulator fast-tracks approvals"),
            "Financials", List.of("Rate outlook lifts lenders", "Payment volumes hit a record"));
    private static final Map<String, List<String>> DOWN = Map.of(
            "Technology", List.of("Export curbs hit technology", "Tech sells off on valuation fears"),
            "Energy", List.of("Oil slides on demand worries", "Windfall tax weighs on energy"),
            "Industrials", List.of("Port strike snarls logistics", "Factory output contracts"),
            "Consumer", List.of("Shoppers pull back", "Input costs squeeze consumer names"),
            "Health care", List.of("Drug pricing rules weigh on health care", "Trial setback hits biotech"),
            "Financials", List.of("Credit worries hit lenders", "Fraud probe rattles payments"));

    private Headlines() {
    }

    static String of(String sector, double move, RandomGenerator random) {
        List<String> lines = (move >= 0 ? UP : DOWN).getOrDefault(sector, List.of(sector + (move >= 0 ? " rallies" : " slides")));
        return lines.get(random.nextInt(lines.size()));
    }
}

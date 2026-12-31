package com.ruzic.stock.market;

import java.util.List;

/** The companies on the market. They are made up, so no price here is mistaken for a real one. */
final class Listing {
    static final List<Stock> STOCKS = List.of(
            new Stock("RIVR", "River Logistics", "Industrials", 42.10, 0.06, 0.28),
            new Stock("VOXL", "Voxel Labs", "Technology", 118.40, 0.14, 0.52),
            new Stock("NOVA", "Nova Energy", "Energy", 67.25, 0.04, 0.36),
            new Stock("ORCA", "Orca Robotics", "Technology", 203.80, 0.12, 0.47),
            new Stock("PINE", "Pine Foods", "Consumer", 31.60, 0.03, 0.18),
            new Stock("HELX", "Helix Bio", "Health care", 88.90, 0.08, 0.61),
            new Stock("QBIT", "Qubit Systems", "Technology", 154.20, 0.18, 0.66),
            new Stock("MINT", "Mint Payments", "Financials", 59.70, 0.07, 0.33),
            new Stock("GRID", "Grid Power", "Energy", 48.30, 0.05, 0.24),
            new Stock("LEDG", "Ledger Bank", "Financials", 73.15, 0.05, 0.26));

    private Listing() {
    }
}

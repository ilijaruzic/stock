package com.ruzic.stock.risk;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.Test;

import com.ruzic.stock.market.Market;

class RiskTest {
    private final Risk risk = new Risk(new Market());

    @Test
    void drawdownIsTheDeepestFallFromAPeak() {
        double[] values = { 100, 120, 90, 110, 60, 80 };
        assertThat(Risk.maxDrawdown(values)).isCloseTo(0.5, within(1e-9));
        assertThat(Risk.drawdownNow(values)).isCloseTo(40.0 / 120, within(1e-9));
    }

    @Test
    void reportsAPortfolio() {
        RiskReport report = risk.of(Portfolio.parse("VOXL:40,ORCA:30,PINE:30"), true);
        assertThat(report.value()).isPositive();
        assertThat(report.volatility()).isPositive();
        assertThat(report.valueAtRisk()).isPositive();
        assertThat(report.series()).hasSizeGreaterThan(500);
        assertThat(report.series().getLast().value()).isCloseTo(report.value(), within(0.05));
        assertThat(report.holdings().stream().mapToDouble(RiskReport.Holding::weight).sum()).isCloseTo(100, within(0.1));
        assertThat(report.holdings().stream().mapToDouble(RiskReport.Holding::riskShare).sum()).isCloseTo(100, within(0.1));
        double[][] matrix = report.correlation().matrix();
        assertThat(matrix[0][0]).isEqualTo(1);
        assertThat(matrix[0][1]).isEqualTo(matrix[1][0]).isBetween(-1.0, 1.0);
    }

    @Test
    void spreadingOutLowersTheRisk() {
        double one = risk.of(Portfolio.parse("QBIT:1"), false).volatility();
        double spread = risk.of(Portfolio.parse("QBIT:1,PINE:1,GRID:1,LEDG:1,RIVR:1"), false).volatility();
        assertThat(spread).isLessThan(one);
    }
}

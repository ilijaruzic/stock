package com.ruzic.stock.risk;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class PortfolioTest {
    @Test
    void scalesWeightsToOne() {
        Portfolio portfolio = Portfolio.parse("voxl:30, PINE:10");
        assertThat(portfolio.weights()).containsEntry("VOXL", 0.75).containsEntry("PINE", 0.25);
    }

    @Test
    void addsUpAStockNamedTwice() {
        assertThat(Portfolio.parse("VOXL:1,VOXL:1,PINE:2").weights()).containsEntry("VOXL", 0.5);
    }

    @Test
    void refusesWhatIsNotAPortfolio() {
        assertThatThrownBy(() -> Portfolio.parse("")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Portfolio.parse("VOXL")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Portfolio.parse("VOXL:x")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Portfolio.parse("VOXL:0")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Portfolio.parse("VOXL:-5")).isInstanceOf(IllegalArgumentException.class);
    }
}

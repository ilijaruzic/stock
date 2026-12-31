package com.ruzic.stock.market;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.random.RandomGenerator;

import org.junit.jupiter.api.Test;

import reactor.test.StepVerifier;

class MarketTest {
    private static final Stock STOCK = new Stock("TEST", "Test Co", "Testing", 50, 0.05, 0.9);
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-31T12:00:00Z"), ZoneOffset.UTC);

    private Market market() {
        return new Market(List.of(STOCK), RandomGenerator.of("L64X128MixRandom"), CLOCK);
    }

    @Test
    void opensWithTenMinutesOfHistoryEndingNow() {
        List<Quote> history = market().history("TEST");
        assertThat(history).hasSize(Market.HISTORY);
        assertThat(history.getFirst().price()).isEqualTo(50);
        assertThat(history.getLast().time()).isEqualTo(CLOCK.instant());
    }

    @Test
    void pricesStayAboveZeroHoweverWildTheStock() {
        Market market = market();
        for (int i = 0; i < 5000; i++) market.tick();
        assertThat(market.history("TEST")).allSatisfy(quote -> assertThat(quote.price()).isPositive());
        assertThat(market.history("TEST")).hasSize(Market.HISTORY);
    }

    @Test
    void tellsEveryMoveToWhoeverWatches() {
        Market market = market();
        StepVerifier.create(market.ticks().take(2))
                .then(market::tick)
                .then(market::tick)
                .assertNext(quotes -> assertThat(quotes).singleElement().extracting(Quote::ticker).isEqualTo("TEST"))
                .assertNext(quotes -> assertThat(quotes.getFirst().open()).isEqualTo(50))
                .verifyComplete();
    }

    @Test
    void stocksInASectorMoveTogether() {
        Stock other = new Stock("PEER", "Peer Co", "Testing", 50, 0.05, 0.9);
        Stock apart = new Stock("APRT", "Apart Co", "Elsewhere", 50, 0.05, 0.9);
        Market market = new Market(List.of(STOCK, other, apart), RandomGenerator.of("L64X128MixRandom"), CLOCK);
        double same = correlation(market.history("TEST"), market.history("PEER"));
        double across = correlation(market.history("TEST"), market.history("APRT"));
        assertThat(same).isGreaterThan(across + 0.2);
    }

    @Test
    void knowsOnlyItsOwnStocks() {
        assertThat(market().quote("NOPE")).isEmpty();
        assertThat(market().history("NOPE")).isEmpty();
    }

    private static double correlation(List<Quote> a, List<Quote> b) {
        int n = a.size() - 1;
        double[] x = new double[n];
        double[] y = new double[n];
        for (int i = 0; i < n; i++) {
            x[i] = Math.log(a.get(i + 1).price() / a.get(i).price());
            y[i] = Math.log(b.get(i + 1).price() / b.get(i).price());
        }
        double mx = Arrays.stream(x).average().orElse(0);
        double my = Arrays.stream(y).average().orElse(0);
        double sxy = 0;
        double sxx = 0;
        double syy = 0;
        for (int i = 0; i < n; i++) {
            sxy += (x[i] - mx) * (y[i] - my);
            sxx += (x[i] - mx) * (x[i] - mx);
            syy += (y[i] - my) * (y[i] - my);
        }
        return sxy / Math.sqrt(sxx * syy);
    }

    @Test
    void changeIsSinceTheOpen() {
        Quote quote = new Quote("TEST", 55, 50, CLOCK.instant());
        assertThat(quote.change()).isEqualTo(5);
        assertThat(quote.changePercent()).isEqualTo(10);
    }
}

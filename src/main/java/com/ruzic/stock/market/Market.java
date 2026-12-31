package com.ruzic.stock.market;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.random.RandomGenerator;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import reactor.core.publisher.Flux;
import reactor.core.publisher.Sinks;

/**
 * The market: every stock's price, moved once a second and told to everyone watching, the last ten
 * minutes of each, so a page that opens has its numbers at once, and now and then news that moves
 * a whole sector.
 */
@Service
public class Market {
    static final int HISTORY = 600;
    static final Duration TICK = Duration.ofSeconds(1);
    /** On average one shock every this many ticks, each spread over a few of them. */
    static final int SHOCK_EVERY = 60;
    static final int SHOCK_TICKS = 4;
    private static final int RECENT_SHOCKS = 12;

    private final Map<String, Stock> stocks = new LinkedHashMap<>();
    private final Map<String, Deque<Quote>> history = new LinkedHashMap<>();
    private final Deque<Shock> shocks = new ArrayDeque<>();
    private final Map<String, Deque<Double>> shocking = new HashMap<>();
    private final Sinks.Many<List<Quote>> ticks = Sinks.many().multicast().directBestEffort();
    private final Sinks.Many<Shock> news = Sinks.many().multicast().directBestEffort();
    private final RandomGenerator random;
    private final RandomWalk walk;
    private final Clock clock;

    public Market() {
        this(Listing.STOCKS, RandomGenerator.of("L64X128MixRandom"), Clock.systemUTC());
    }

    Market(List<Stock> listed, RandomGenerator random, Clock clock) {
        this.random = random;
        this.walk = new RandomWalk(random);
        this.clock = clock;
        for (Stock stock : listed) {
            stocks.put(stock.ticker(), stock);
            history.put(stock.ticker(), new ArrayDeque<>(HISTORY + 1));
        }
        backfill(clock.instant());
    }

    /** The stocks, in the order they are listed. */
    public List<Stock> stocks() {
        return List.copyOf(stocks.values());
    }

    public Optional<Stock> stock(String ticker) {
        return Optional.ofNullable(stocks.get(ticker));
    }

    /** A stock's latest price. */
    public synchronized Optional<Quote> quote(String ticker) {
        Deque<Quote> quotes = history.get(ticker);
        return quotes == null ? Optional.empty() : Optional.of(quotes.getLast());
    }

    /** A stock's prices over the last ten minutes, oldest first. */
    public synchronized List<Quote> history(String ticker) {
        Deque<Quote> quotes = history.get(ticker);
        return quotes == null ? List.of() : List.copyOf(quotes);
    }

    /** The latest news, newest first. */
    public synchronized List<Shock> shocks() {
        return List.copyOf(shocks);
    }

    /** Every stock's new price, all of a tick together, from now on. */
    public Flux<List<Quote>> ticks() {
        return ticks.asFlux();
    }

    /** News as it breaks, from now on. */
    public Flux<Shock> news() {
        return news.asFlux();
    }

    @Scheduled(fixedRateString = "${market.tick:1000}")
    public void tick() {
        Instant now = clock.instant();
        Shock shock = maybeShock(now);
        List<Quote> moved = step(now);
        if (shock != null) news.tryEmitNext(shock);
        ticks.tryEmitNext(moved);
    }

    private synchronized List<Quote> step(Instant now) {
        double market = walk.shared();
        Map<String, Double> sectors = new HashMap<>();
        Map<String, Double> shocked = new HashMap<>();
        for (Map.Entry<String, Deque<Double>> pending : shocking.entrySet()) {
            Double move = pending.getValue().pollFirst();
            if (move != null) shocked.put(pending.getKey(), move);
        }
        shocking.values().removeIf(Deque::isEmpty);
        List<Quote> moved = new ArrayList<>(stocks.size());
        for (Stock stock : stocks.values()) {
            double sector = sectors.computeIfAbsent(stock.sector(), s -> walk.shared());
            Deque<Quote> quotes = history.get(stock.ticker());
            Quote last = quotes.getLast();
            double price = walk.next(last.price(), stock, market, sector, shocked.getOrDefault(stock.sector(), 0.0));
            Quote next = new Quote(stock.ticker(), round(price), last.open(), now);
            quotes.addLast(next);
            if (quotes.size() > HISTORY) quotes.removeFirst();
            moved.add(next);
        }
        return moved;
    }

    /** Now and then a sector's news: a move of two to six percent, up or down, over a few ticks. */
    private synchronized Shock maybeShock(Instant now) {
        if (random.nextInt(SHOCK_EVERY) != 0) return null;
        List<String> sectors = stocks.values().stream().map(Stock::sector).distinct().toList();
        String sector = sectors.get(random.nextInt(sectors.size()));
        if (shocking.containsKey(sector)) return null;
        double size = 2 + random.nextDouble() * 4;
        double move = random.nextBoolean() ? size : -size;
        double perTick = Math.log(1 + move / 100) / SHOCK_TICKS;
        Deque<Double> steps = new ArrayDeque<>();
        for (int i = 0; i < SHOCK_TICKS; i++) steps.add(perTick);
        shocking.put(sector, steps);
        Shock shock = new Shock(sector, Math.round(move * 10) / 10.0, Headlines.of(sector, move, random), now);
        shocks.addFirst(shock);
        if (shocks.size() > RECENT_SHOCKS) shocks.removeLast();
        return shock;
    }

    /** The ten minutes before the market started here, walked the same way, ending at now. */
    private void backfill(Instant now) {
        Instant start = now.minus(TICK.multipliedBy(HISTORY - 1));
        for (Stock stock : stocks.values()) {
            history.get(stock.ticker()).addLast(new Quote(stock.ticker(), stock.open(), stock.open(), start));
        }
        for (int i = 1; i < HISTORY; i++) step(start.plus(TICK.multipliedBy(i)));
    }

    private static double round(double price) {
        return Math.round(price * 100) / 100.0;
    }
}

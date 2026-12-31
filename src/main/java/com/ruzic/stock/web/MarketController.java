package com.ruzic.stock.web;

import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.ruzic.stock.market.Market;
import com.ruzic.stock.market.Quote;
import com.ruzic.stock.market.Shock;
import com.ruzic.stock.market.Stock;

import reactor.core.publisher.Flux;

/**
 * The market for the page:
 *   GET /api/stocks                    every stock with its latest price
 *   GET /api/stocks/{ticker}/history   a stock's last ten minutes
 *   GET /api/quotes?tickers=A,B        the prices as they move, as server-sent events (every
 *                                      stock when no tickers are given), with a heartbeat to keep
 *                                      the connection open through proxies
 *   GET /api/news                      the latest news that moved a sector, newest first
 */
@RestController
@RequestMapping("/api")
public class MarketController {
    static final Duration HEARTBEAT = Duration.ofSeconds(15);

    private final Market market;

    public MarketController(Market market) {
        this.market = market;
    }

    @GetMapping("/stocks")
    public List<StockView> stocks() {
        return market.stocks().stream()
                .map(stock -> StockView.of(stock, market.quote(stock.ticker()).orElseThrow()))
                .toList();
    }

    @GetMapping("/stocks/{ticker}/history")
    public List<Quote> history(@PathVariable String ticker) {
        Stock stock = market.stock(ticker).orElseThrow(() -> unknown(ticker));
        return market.history(stock.ticker());
    }

    @GetMapping("/news")
    public List<Shock> news() {
        return market.shocks();
    }

    @GetMapping(path = "/quotes", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<ServerSentEvent<Quote>> quotes(@RequestParam(required = false) String tickers) {
        Set<String> wanted = wanted(tickers);
        Flux<ServerSentEvent<Quote>> prices = market.ticks()
                .flatMapIterable(quotes -> quotes)
                .filter(quote -> wanted.isEmpty() || wanted.contains(quote.ticker()))
                .map(quote -> ServerSentEvent.builder(quote).event("quote").build());
        Flux<ServerSentEvent<Quote>> heartbeat = Flux.interval(HEARTBEAT)
                .map(beat -> ServerSentEvent.<Quote>builder().comment("heartbeat").build());
        return Flux.merge(prices, heartbeat);
    }

    private Set<String> wanted(String tickers) {
        if (tickers == null || tickers.isBlank()) return Set.of();
        Set<String> wanted = Arrays.stream(tickers.split(","))
                .map(String::trim)
                .filter(ticker -> !ticker.isEmpty())
                .collect(Collectors.toSet());
        for (String ticker : wanted) {
            if (market.stock(ticker).isEmpty()) throw unknown(ticker);
        }
        return wanted;
    }

    private static ResponseStatusException unknown(String ticker) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "No stock " + ticker);
    }
}

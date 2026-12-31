package com.ruzic.stock.web;

import org.springframework.http.MediaType;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.ruzic.stock.market.Market;
import com.ruzic.stock.risk.Portfolio;
import com.ruzic.stock.risk.Risk;
import com.ruzic.stock.risk.RiskReport;

import reactor.core.publisher.Flux;

/**
 * A portfolio's risk, the portfolio given as TICKER:WEIGHT pairs:
 *   GET /api/risk?portfolio=VOXL:40,PINE:60          its risk now, with its value over ten minutes
 *   GET /api/risk/stream?portfolio=VOXL:40,PINE:60   its risk again at every price move ("risk"
 *                                                    events), and the news as it breaks ("shock")
 */
@RestController
@RequestMapping("/api/risk")
public class RiskController {
    private final Market market;
    private final Risk risk;

    public RiskController(Market market, Risk risk) {
        this.market = market;
        this.risk = risk;
    }

    @GetMapping
    public RiskReport now(@RequestParam String portfolio) {
        return risk.of(Portfolio.parse(portfolio), true);
    }

    @GetMapping(path = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<ServerSentEvent<Object>> stream(@RequestParam String portfolio) {
        Portfolio held = Portfolio.parse(portfolio);
        risk.of(held, false);
        Flux<ServerSentEvent<Object>> reports = market.ticks()
                .map(tick -> ServerSentEvent.<Object>builder(risk.of(held, false)).event("risk").build());
        Flux<ServerSentEvent<Object>> news = market.news()
                .map(shock -> ServerSentEvent.<Object>builder(shock).event("shock").build());
        Flux<ServerSentEvent<Object>> heartbeat = Flux.interval(MarketController.HEARTBEAT)
                .map(beat -> ServerSentEvent.<Object>builder().comment("heartbeat").build());
        return Flux.merge(reports, news, heartbeat);
    }
}

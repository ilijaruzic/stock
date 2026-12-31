package com.ruzic.stock.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.http.MediaType;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.test.web.reactive.server.WebTestClient;

import com.ruzic.stock.market.Market;
import com.ruzic.stock.market.Quote;

import reactor.core.publisher.Flux;
import reactor.test.StepVerifier;

@SpringBootTest(properties = "market.tick=50")
class MarketControllerTest {
    @Autowired
    private ApplicationContext context;

    @Autowired
    private Market market;

    private WebTestClient client;

    @BeforeEach
    void client() {
        client = WebTestClient.bindToApplicationContext(context).build();
    }

    @Test
    void listsEveryStockWithItsPrice() {
        client.get().uri("/api/stocks").exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.length()").isEqualTo(market.stocks().size())
                .jsonPath("$[0].ticker").isEqualTo("RIVR")
                .jsonPath("$[0].quote.price").isNumber()
                .jsonPath("$[0].quote.changePercent").isNumber();
    }

    @Test
    void givesAStocksHistory() {
        client.get().uri("/api/stocks/VOXL/history").exchange()
                .expectStatus().isOk()
                .expectBody().jsonPath("$.length()").value(length -> assertThat((Integer) length).isGreaterThan(500));
    }

    @Test
    void anUnknownStockIsNotFound() {
        client.get().uri("/api/stocks/NOPE/history").exchange().expectStatus().isNotFound();
        client.get().uri("/api/quotes?tickers=NOPE").exchange().expectStatus().isNotFound();
    }

    @Test
    void streamsOnlyTheStocksAskedFor() {
        Flux<ServerSentEvent<Quote>> events = client.get().uri("/api/quotes?tickers=ORCA,MINT")
                .accept(MediaType.TEXT_EVENT_STREAM)
                .exchange()
                .expectStatus().isOk()
                .returnResult(new ParameterizedTypeReference<ServerSentEvent<Quote>>() { })
                .getResponseBody();
        StepVerifier.create(events.filter(event -> event.data() != null).take(6))
                .thenConsumeWhile(event -> event.data().ticker().equals("ORCA") || event.data().ticker().equals("MINT"))
                .verifyComplete();
    }

    @Test
    void reportsAPortfoliosRisk() {
        client.get().uri("/api/risk?portfolio=VOXL:50,PINE:50").exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.valueAtRisk").isNumber()
                .jsonPath("$.holdings.length()").isEqualTo(2)
                .jsonPath("$.correlation.matrix[0][0]").isEqualTo(1.0)
                .jsonPath("$.series.length()").value(length -> assertThat((Integer) length).isGreaterThan(500));
    }

    @Test
    void refusesABadPortfolio() {
        client.get().uri("/api/risk?portfolio=VOXL").exchange().expectStatus().isBadRequest();
        client.get().uri("/api/risk?portfolio=NOPE:1").exchange().expectStatus().isNotFound();
    }

    @Test
    void streamsRiskAsPricesMove() {
        Flux<ServerSentEvent<String>> events = client.get().uri("/api/risk/stream?portfolio=ORCA:1,MINT:1")
                .accept(MediaType.TEXT_EVENT_STREAM)
                .exchange()
                .expectStatus().isOk()
                .returnResult(new ParameterizedTypeReference<ServerSentEvent<String>>() { })
                .getResponseBody();
        StepVerifier.create(events.filter(event -> "risk".equals(event.event())).take(2))
                .thenConsumeWhile(event -> event.data().contains("valueAtRisk"))
                .verifyComplete();
    }

    @Test
    void servesThePage() {
        client.get().uri("/").exchange().expectStatus().isOk();
        client.get().uri("/app.js").exchange().expectStatus().isOk();
    }
}

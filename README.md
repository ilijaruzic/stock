# stock

A portfolio's risk, live in the browser. Build a portfolio from a handful of made-up companies and
watch its risk worked out again at every price move: a reactive Spring Boot service moves the
prices once a second and streams the portfolio's risk report to the page as server-sent events.

- Value and profit since the open, on $100,000 put in at the opening prices.
- Volatility over a year, value at risk for one day at 95%, and the drawdown from the peak.
- Where the risk comes from: each holding's share of the risk next to its share of the money.
- How the holdings move together, as a correlation heatmap.
- Limits for value at risk and the drawdown that raise an alert when crossed.
- Sector news that moves a whole sector at once, so the risk shifts as it would in a real market.

Prices follow a factor model: each stock moves with the market, with its sector and on its own,
which is what makes stocks in one sector move together and spreading out lower the risk. The
last ten minutes are kept, so every number is there the moment the page opens.

A demo runs at https://stock.ilijaruzic.rs/demo: with no server behind it, the page runs the same
market and risk sums in the browser.

## Run

Needs Java 25 or later.

```
./mvnw spring-boot:run
```

Then open http://localhost:8080.

## API

| | |
|---|---|
| `GET /api/stocks` | every stock with its latest price |
| `GET /api/stocks/{ticker}/history` | a stock's last ten minutes |
| `GET /api/quotes?tickers=A,B` | prices as they move, as server-sent events |
| `GET /api/news` | the latest sector news |
| `GET /api/risk?portfolio=VOXL:40,PINE:60` | a portfolio's risk now, with its value over ten minutes |
| `GET /api/risk/stream?portfolio=VOXL:40,PINE:60` | its risk at every price move, and the news, as server-sent events |

## License

Copyright 2020-2027 Ilija Ruzic. All rights reserved.

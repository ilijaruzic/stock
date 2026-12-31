package com.ruzic.stock.market;

import java.time.Instant;

/** News that moves a whole sector at once, by a move in percent spread over a few seconds. */
public record Shock(String sector, double move, String headline, Instant time) {
}

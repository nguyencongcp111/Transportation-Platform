package com.transportation.transport.fleet.domain;

import java.util.ArrayList;
import java.util.List;

/**
 * Built-in seat layouts (plan C10): regular grids. Seat number = (row - 1) * cols + col, two digits, after a
 * letter per deck.
 */
public enum SeatLayoutTemplate {

    LIMOUSINE_9("Limousine 9 chỗ", 3, 3, "L"),
    SEATER_28("Ghế ngồi 28 chỗ", 7, 4, "S"),
    SLEEPER_36("Giường nằm 2 tầng 36 chỗ", 6, 3, "A", "B");

    public record TemplateSeat(String seatCode, int deck, int row, int col) {
    }

    private final String displayName;
    private final int rows;
    private final int cols;
    private final String[] deckPrefixes;

    SeatLayoutTemplate(String displayName, int rows, int cols, String... deckPrefixes) {
        this.displayName = displayName;
        this.rows = rows;
        this.cols = cols;
        this.deckPrefixes = deckPrefixes;
    }

    public String displayName() {
        return displayName;
    }

    public int decks() {
        return deckPrefixes.length;
    }

    public int rows() {
        return rows;
    }

    public int cols() {
        return cols;
    }

    public int seatCount() {
        return decks() * rows * cols;
    }

    /** Ordered by deck, row, column. */
    public List<TemplateSeat> seats() {
        List<TemplateSeat> seats = new ArrayList<>(seatCount());
        for (int deck = 1; deck <= decks(); deck++) {
            for (int row = 1; row <= rows; row++) {
                for (int col = 1; col <= cols; col++) {
                    String code = deckPrefixes[deck - 1] + "%02d".formatted((row - 1) * cols + col);
                    seats.add(new TemplateSeat(code, deck, row, col));
                }
            }
        }
        return seats;
    }
}

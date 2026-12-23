package com.transportation.transport.fleet.infra;

import com.transportation.transport.fleet.api.SeatLayoutResponse;
import com.transportation.transport.fleet.api.SeatLayoutSummary;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** vehicle_layout and its seats, always scoped to one provider. */
@Repository
public class SeatLayoutQueries {

    public record NewSeat(String seatCode, int deck, int row, int col, UUID seatClassId) {
    }

    private final NamedParameterJdbcTemplate jdbc;

    public SeatLayoutQueries(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<String> name(UUID providerId, UUID layoutId) {
        return jdbc.queryForList("select name from vehicle_layout where provider_id = :p and id = :id",
                new MapSqlParameterSource("p", providerId).addValue("id", layoutId), String.class).stream().findFirst();
    }

    /** Like {@link #name}, holding the row so the layout cannot change while a trip using it opens. */
    public Optional<String> lock(UUID providerId, UUID layoutId) {
        return jdbc.queryForList("select name from vehicle_layout where provider_id = :p and id = :id for update",
                new MapSqlParameterSource("p", providerId).addValue("id", layoutId), String.class).stream().findFirst();
    }

    public List<SeatLayoutResponse.Seat> seats(UUID layoutId) {
        return jdbc.query("""
                select s.seat_code, s.deck, s.row_no, s.col_no, s.seat_class_id, sc.name as class_name
                from seat s join seat_class sc on sc.id = s.seat_class_id
                where s.layout_id = :id order by s.deck, s.row_no, s.col_no""",
                new MapSqlParameterSource("id", layoutId),
                (rs, i) -> new SeatLayoutResponse.Seat(rs.getString("seat_code"), rs.getInt("deck"), rs.getInt("row_no"),
                        rs.getInt("col_no"), rs.getObject("seat_class_id", UUID.class), rs.getString("class_name")));
    }

    public Optional<SeatLayoutSummary> summary(UUID providerId, UUID layoutId) {
        return list(providerId).stream().filter(l -> l.layoutId().equals(layoutId)).findFirst();
    }

    public List<SeatLayoutSummary> list(UUID providerId) {
        return jdbc.query("""
                select l.id, l.name, count(s.id) as seat_count, coalesce(max(s.deck), 0) as decks,
                       coalesce(max(s.row_no), 0) as max_row, coalesce(max(s.col_no), 0) as max_col,
                       coalesce(string_agg(distinct sc.name, '|' order by sc.name), '') as class_names
                from vehicle_layout l
                left join seat s on s.layout_id = l.id
                left join seat_class sc on sc.id = s.seat_class_id
                where l.provider_id = :p
                group by l.id, l.name order by l.name, l.id""", new MapSqlParameterSource("p", providerId),
                (rs, i) -> new SeatLayoutSummary(rs.getObject("id", UUID.class), rs.getString("name"),
                        rs.getInt("seat_count"), rs.getInt("decks"), rs.getInt("max_row"), rs.getInt("max_col"),
                        rs.getString("class_names").isEmpty() ? List.of()
                                : Arrays.asList(rs.getString("class_names").split("\\|"))));
    }

    public void insert(UUID providerId, UUID layoutId, String name, List<NewSeat> seats, Instant now) {
        jdbc.update("""
                insert into vehicle_layout (id, provider_id, name, created_at, updated_at)
                values (:id, :p, :name, :now, :now)""", new MapSqlParameterSource("id", layoutId)
                .addValue("p", providerId).addValue("name", name).addValue("now", Timestamp.from(now)));
        MapSqlParameterSource[] rows = seats.stream().map(s -> new MapSqlParameterSource("id", UUID.randomUUID())
                .addValue("layout", layoutId).addValue("code", s.seatCode()).addValue("deck", s.deck())
                .addValue("row", s.row()).addValue("col", s.col()).addValue("class", s.seatClassId()))
                .toArray(MapSqlParameterSource[]::new);
        jdbc.batchUpdate("""
                insert into seat (id, layout_id, seat_code, deck, row_no, col_no, seat_class_id)
                values (:id, :layout, :code, :deck, :row, :col, :class)""", rows);
    }

    public void assign(UUID layoutId, String seatCode, UUID seatClassId) {
        jdbc.update("update seat set seat_class_id = :class where layout_id = :layout and seat_code = :code",
                new MapSqlParameterSource("class", seatClassId).addValue("layout", layoutId).addValue("code", seatCode));
    }

    public void rename(UUID layoutId, String seatCode, String newSeatCode) {
        jdbc.update("update seat set seat_code = :new where layout_id = :layout and seat_code = :code",
                new MapSqlParameterSource("new", newSeatCode).addValue("layout", layoutId).addValue("code", seatCode));
    }

    public void touch(UUID layoutId, Instant now) {
        jdbc.update("update vehicle_layout set updated_at = :now where id = :id",
                new MapSqlParameterSource("now", Timestamp.from(now)).addValue("id", layoutId));
    }
}

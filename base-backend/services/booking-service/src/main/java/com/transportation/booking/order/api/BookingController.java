package com.transportation.booking.order.api;

import com.transportation.booking.common.api.PageResponse;
import com.transportation.booking.order.domain.BookingGroup;
import com.transportation.booking.order.domain.BookingService;
import com.transportation.booking.order.domain.BookingService.Created;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Bookings of the signed-in customer (design §8.5); SecurityConfig asks for the customer role. */
@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingService bookings;

    public BookingController(BookingService bookings) {
        this.bookings = bookings;
    }

    /** 201 for a new booking, 200 when this Idempotency-Key already made one. */
    @PostMapping
    ResponseEntity<BookingResponse> create(@AuthenticationPrincipal Jwt jwt,
            @RequestHeader("Idempotency-Key") UUID key, @Valid @RequestBody CreateBookingRequest request) {
        Created created = bookings.create(customer(jwt), key, request);
        return ResponseEntity.status(created.isNew() ? HttpStatus.CREATED : HttpStatus.OK).body(created.booking());
    }

    @GetMapping
    ResponseEntity<PageResponse<BookingSummary>> list(@AuthenticationPrincipal Jwt jwt,
            @RequestParam BookingGroup group, @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(bookings.list(customer(jwt), group, page, size));
    }

    @GetMapping("/{bookingId}")
    ResponseEntity<BookingResponse> get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID bookingId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(bookings.get(customer(jwt), bookingId));
    }

    private static UUID customer(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}

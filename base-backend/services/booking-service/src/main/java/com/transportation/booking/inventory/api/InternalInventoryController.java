package com.transportation.booking.inventory.api;

import com.transportation.booking.inventory.domain.AvailabilityService;
import com.transportation.booking.inventory.domain.InventoryInitService;
import com.transportation.booking.inventory.domain.SaleStateService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Internal API for transport-service; protected by InternalTokenFilter and never routed by the gateway. */
@RestController
public class InternalInventoryController {

    private final InventoryInitService initService;
    private final AvailabilityService availabilityService;
    private final SaleStateService saleStateService;

    public InternalInventoryController(InventoryInitService initService, AvailabilityService availabilityService,
            SaleStateService saleStateService) {
        this.initService = initService;
        this.availabilityService = availabilityService;
        this.saleStateService = saleStateService;
    }

    @PostMapping("/internal/inventory/availability/batch")
    AvailabilityBatchResponse availability(@Valid @RequestBody AvailabilityBatchRequest request) {
        return availabilityService.availability(request.tripIds());
    }

    @PatchMapping("/internal/trips/{tripId}/inventory/sale-state")
    SaleStateResponse changeSaleState(@PathVariable UUID tripId, @Valid @RequestBody SaleStateRequest request) {
        return new SaleStateResponse(tripId, saleStateService.change(tripId, request.providerId(),
                request.status().inventoryStatus()).name());
    }

    @PutMapping("/internal/trips/{tripId}/inventory")
    ResponseEntity<InitInventoryResponse> init(@PathVariable UUID tripId,
            @Valid @RequestBody InitInventoryRequest request) {
        InitInventoryResponse response = initService.init(tripId, request);
        return ResponseEntity.status(response.created() ? HttpStatus.CREATED : HttpStatus.OK).body(response);
    }
}

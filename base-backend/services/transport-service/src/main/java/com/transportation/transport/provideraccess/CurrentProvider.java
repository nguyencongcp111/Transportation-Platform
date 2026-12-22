package com.transportation.transport.provideraccess;

import java.util.UUID;

/** The provider the signed-in user works for, resolved on the server (plan C1). */
public record CurrentProvider(UUID providerId, UUID userId, String position) {
}

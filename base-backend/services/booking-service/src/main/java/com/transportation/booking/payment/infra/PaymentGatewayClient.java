package com.transportation.booking.payment.infra;

import com.transportation.booking.common.web.RequestIdFilter;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/** Asks the payment gateway for payments (design §8.6) and refunds (§8.10). Never call it inside a transaction. */
@Component
public class PaymentGatewayClient {

    private static final Logger log = LoggerFactory.getLogger(PaymentGatewayClient.class);

    /** What the gateway said; httpStatus is null when it gave no usable answer. */
    public sealed interface Answer {

        Integer httpStatus();

        record Accepted(Integer httpStatus, String gatewayTransactionRef, String qrPayload) implements Answer {
        }

        record Refused(Integer httpStatus, String code) implements Answer {
        }

        record Unavailable(Integer httpStatus) implements Answer {
        }
    }

    /** The same for a refund. */
    public sealed interface RefundAnswer {

        record Refunded(Integer httpStatus, String gatewayRefundRef) implements RefundAnswer {
        }

        record Refused(Integer httpStatus, String code) implements RefundAnswer {
        }

        record Unavailable(Integer httpStatus) implements RefundAnswer {
        }
    }

    record CreatePayment(UUID paymentId, long amount, String description, Instant deadline, String callbackUrl) {
    }

    record PaymentCreated(String gatewayTransactionRef, String qrPayload) {
    }

    record CreateRefund(String gatewayTransactionRef, long amount) {
    }

    record RefundCreated(String gatewayRefundRef) {
    }

    private final RestClient http;
    private final String callbackUrl;

    public PaymentGatewayClient(PaymentProperties properties) {
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(1)).build());
        factory.setReadTimeout(properties.timeout());
        this.callbackUrl = properties.callbackUrl();
        this.http = RestClient.builder().baseUrl(properties.gatewayUrl()).requestFactory(factory)
                .requestInitializer(request -> {
                    String requestId = MDC.get(RequestIdFilter.MDC_KEY);
                    if (requestId != null) {
                        request.getHeaders().set(RequestIdFilter.HEADER, requestId);
                    }
                })
                .build();
    }

    /** Asks a second time when the first answer got lost: the gateway knows the payment by its id. */
    public Answer create(UUID paymentId, long amount, String description, Instant deadline) {
        CreatePayment request = new CreatePayment(paymentId, amount, description, deadline, callbackUrl);
        Answer answer = ask(request);
        return answer instanceof Answer.Unavailable ? ask(request) : answer;
    }

    private Answer ask(CreatePayment request) {
        try {
            var response = http.post().uri("/simulator/payments").body(request).retrieve()
                    .toEntity(PaymentCreated.class);
            PaymentCreated created = response.getBody();
            if (created == null || created.gatewayTransactionRef() == null) {
                log.error("The payment gateway accepted payment {} without a reference", request.paymentId());
                return new Answer.Unavailable(response.getStatusCode().value());
            }
            return new Answer.Accepted(response.getStatusCode().value(), created.gatewayTransactionRef(),
                    created.qrPayload());
        } catch (HttpClientErrorException e) {
            log.warn("The payment gateway refused payment {} with {}", request.paymentId(), e.getStatusCode());
            return new Answer.Refused(e.getStatusCode().value(), code(e));
        } catch (RestClientException e) {
            log.warn("The payment gateway did not answer for payment {}", request.paymentId(), e);
            return new Answer.Unavailable(null);
        }
    }

    /** One attempt: the caller asks again later, with the same id. */
    public RefundAnswer refund(UUID refundId, String gatewayTransactionRef, long amount) {
        try {
            var response = http.post().uri("/simulator/refunds").header("Idempotency-Key", refundId.toString())
                    .body(new CreateRefund(gatewayTransactionRef, amount)).retrieve().toEntity(RefundCreated.class);
            RefundCreated created = response.getBody();
            if (created == null || created.gatewayRefundRef() == null) {
                log.error("The payment gateway accepted refund {} without a reference", refundId);
                return new RefundAnswer.Unavailable(response.getStatusCode().value());
            }
            return new RefundAnswer.Refunded(response.getStatusCode().value(), created.gatewayRefundRef());
        } catch (HttpClientErrorException e) {
            log.warn("The payment gateway refused refund {} with {}", refundId, e.getStatusCode());
            return new RefundAnswer.Refused(e.getStatusCode().value(), code(e));
        } catch (RestClientException e) {
            log.warn("The payment gateway did not answer for refund {}", refundId, e);
            return new RefundAnswer.Unavailable(e instanceof RestClientResponseException answered
                    ? answered.getStatusCode().value() : null);
        }
    }

    private static String code(HttpClientErrorException e) {
        try {
            Map<?, ?> problem = e.getResponseBodyAs(Map.class);
            return problem != null && problem.get("code") instanceof String code ? code : "REFUSED";
        } catch (RuntimeException unreadable) {
            return "REFUSED";
        }
    }
}

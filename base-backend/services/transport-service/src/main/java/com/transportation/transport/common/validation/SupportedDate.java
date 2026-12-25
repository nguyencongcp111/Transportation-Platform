package com.transportation.transport.common.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * A date with a year from 1 to 9999. ISO dates may be far larger ("+999999999-12-31"), beyond what date arithmetic and
 * the database can handle. Years such as 0202 stay valid: a date field sends them while the year is being typed.
 */
@Documented
@Constraint(validatedBy = SupportedDateValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.METHOD})
@Retention(RetentionPolicy.RUNTIME)
public @interface SupportedDate {

    String message() default "must be between 0001-01-01 and 9999-12-31";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}

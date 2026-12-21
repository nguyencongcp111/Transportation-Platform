-- Provider onboarding (task 15, design §12.4): the application is the provider row itself.
-- Demo providers from the local seed keep the new columns null.
ALTER TABLE provider DROP CONSTRAINT provider_status_check;
ALTER TABLE provider ADD CONSTRAINT provider_status_check
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'));

ALTER TABLE provider
    ADD COLUMN applicant_user_id uuid UNIQUE,
    ADD COLUMN tax_code          varchar(14),
    ADD COLUMN address           varchar(255),
    ADD COLUMN rejection_reason  varchar(500),
    ADD COLUMN submitted_at      timestamptz,
    ADD COLUMN reviewed_at       timestamptz,
    ADD COLUMN reviewed_by       uuid,
    ADD COLUMN version           bigint NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX provider_tax_code_key ON provider (tax_code) WHERE tax_code IS NOT NULL;

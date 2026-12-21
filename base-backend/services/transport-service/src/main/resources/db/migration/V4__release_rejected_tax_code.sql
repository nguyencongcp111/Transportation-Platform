-- A rejected application no longer holds its tax code: rejecting a bogus application (someone else's MST)
-- must let the real company register it. Pending, approved and suspended providers still keep theirs unique.
DROP INDEX provider_tax_code_key;
CREATE UNIQUE INDEX provider_tax_code_key ON provider (tax_code)
    WHERE tax_code IS NOT NULL AND status <> 'REJECTED';

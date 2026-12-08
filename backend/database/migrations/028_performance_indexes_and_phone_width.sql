-- Migration 028: Performance indexes, international phone column widths, and email-only alert subscriptions

-- 1. Performance indexes for fast mobile broker & admin dashboards
CREATE INDEX IF NOT EXISTS idx_listings_blocker_created
    ON listings (blocker_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_listings_status_disabled_created
    ON listings (status, is_disabled, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_listing_photos_listing_sort
    ON listing_photos (listing_id, sort_order, created_at);

CREATE INDEX IF NOT EXISTS idx_contact_unlocks_listing_id
    ON contact_unlocks (listing_id);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_type_status_exp
    ON subscriptions (user_id, subscription_type, status, expires_at DESC);

CREATE INDEX IF NOT EXISTS idx_subscriptions_blocker_status_exp
    ON subscriptions (blocker_id, status, expires_at DESC);

CREATE INDEX IF NOT EXISTS idx_payments_user_status_created
    ON payments (user_id, status, created_at DESC);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'area_highlights'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_area_highlights_district_lower ON area_highlights (LOWER(district_name))';
    END IF;
END $$;

-- 2. Support full international E.164 phone numbers cleanly (up to VARCHAR(30))
ALTER TABLE users
    ALTER COLUMN phone TYPE VARCHAR(30);

ALTER TABLE listings
    ALTER COLUMN owner_phone TYPE VARCHAR(30);

-- 3. Allow email-only or phone/WhatsApp alert subscriptions with subscriber name
ALTER TABLE alert_subscriptions
    ALTER COLUMN phone DROP NOT NULL;

ALTER TABLE alert_subscriptions
    ADD COLUMN IF NOT EXISTS subscriber_name VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS uq_alert_subscriptions_email_lower
    ON alert_subscriptions (LOWER(email))
    WHERE email IS NOT NULL AND email <> '';

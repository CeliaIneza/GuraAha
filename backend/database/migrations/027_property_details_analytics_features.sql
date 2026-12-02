-- Migration 027: Property Details (Bedrooms, Bathrooms, Garages, Backend-Editable Features, Video Tour, Map Coords),
-- Analytics & User Engagement Tracking, and Inactivity Timeout Setting

-- 1. Optional extended property details on listings
ALTER TABLE listings ADD COLUMN IF NOT EXISTS bedrooms INTEGER;
ALTER TABLE listings ADD COLUMN IF NOT EXISTS bathrooms INTEGER;
ALTER TABLE listings ADD COLUMN IF NOT EXISTS garages INTEGER;
ALTER TABLE listings ADD COLUMN IF NOT EXISTS features JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE listings ADD COLUMN IF NOT EXISTS video_url TEXT;
ALTER TABLE listings ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE listings ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
ALTER TABLE listings ADD COLUMN IF NOT EXISTS map_zoom INTEGER DEFAULT 15;

-- 2. Backend-editable Property Features catalog (so each listing can select relevant features and Admin can edit features dynamically)
CREATE TABLE IF NOT EXISTS property_features (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(100) UNIQUE NOT NULL,
    name_en VARCHAR(120) NOT NULL,
    name_rw VARCHAR(120) NOT NULL,
    name_fr VARCHAR(120) NOT NULL,
    icon VARCHAR(50) DEFAULT 'check',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO property_features (slug, name_en, name_rw, name_fr, icon, sort_order)
VALUES
    ('water-tank', 'Water tank', 'Ikigega cy''amazi', 'Citerne d''eau', 'droplets', 1),
    ('solar-water-heater', 'Solar water heater', 'Icyuma gishyushya amazi n''izuba', 'Chauffe-eau solaire', 'sun', 2),
    ('backup-generator', 'Backup generator / Inverter', 'Moteri / Inverter y''amashanyarazi', 'Générateur de secours', 'zap', 3),
    ('fitted-kitchen', 'Fitted kitchen', 'Igikoni kigezweho', 'Cuisine équipée', 'utensils', 4),
    ('paved-compound', 'Paved compound', 'Imbuga ishashe (Pave)', 'Cour pavée', 'grid', 5),
    ('perimeter-fence', 'Perimeter fence & Gate', 'Urugo rufunze n''irembo', 'Clôture et portail', 'shield', 6),
    ('security-cctv', 'Security guard / CCTV', 'Umutekano / Kamera za CCTV', 'Gardiennage / CCTV', 'camera', 7),
    ('annex-quarters', 'Annex / Servant quarters', 'Inzu nto y''inyongera (Annex)', 'Dépendance / Annexe', 'home', 8),
    ('garden-yard', 'Garden & Green yard', 'Ubusitani', 'Jardin', 'trees', 9),
    ('balcony-terrace', 'Balcony / Terrace', 'Ibaraza (Balcony)', 'Balcon / Terrasse', 'wind', 10),
    ('swimming-pool', 'Swimming pool', 'Pisine (Swimming pool)', 'Piscine', 'waves', 11),
    ('tarmac-access', 'Tarmac road access', 'Umuhanda wa kaburimbo', 'Accès route asphaltée', 'route', 12),
    ('electricity-water', 'Electricity & Water connected', 'Amashanyarazi n''amazi birahari', 'Eau et électricité connectées', 'plug', 13),
    ('fibre-internet', 'High-speed fibre ready', 'Interineti ya Fibre irahari', 'Fibre optique disponible', 'wifi', 14),
    ('storage-room', 'Storage room', 'Ububiko (Store)', 'Débarras / Stockage', 'box', 15),
    ('freehold-title', 'Freehold / Ready UPI title', 'Icyangombwa cyuzuye (UPI)', 'Titre foncier complet', 'file-check', 16)
ON CONFLICT (slug) DO NOTHING;

-- 3. Website Traffic & User Activity Analytics Events
CREATE TABLE IF NOT EXISTS analytics_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visitor_id VARCHAR(120) NOT NULL,
    session_id VARCHAR(120) NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    user_role VARCHAR(30),
    event_type VARCHAR(50) NOT NULL DEFAULT 'page_view',
    path VARCHAR(255) NOT NULL,
    page_title VARCHAR(255),
    referrer VARCHAR(500),
    listing_id UUID REFERENCES listings(id) ON DELETE SET NULL,
    device_type VARCHAR(30) DEFAULT 'desktop',
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_created_at ON analytics_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_visitor_id ON analytics_events(visitor_id);
CREATE INDEX IF NOT EXISTS idx_analytics_session_id ON analytics_events(session_id);
CREATE INDEX IF NOT EXISTS idx_analytics_user_id ON analytics_events(user_id);
CREATE INDEX IF NOT EXISTS idx_analytics_event_type ON analytics_events(event_type);
CREATE INDEX IF NOT EXISTS idx_analytics_path ON analytics_events(path);
CREATE INDEX IF NOT EXISTS idx_analytics_listing_id ON analytics_events(listing_id);

-- 4. Security Inactivity Timeout Setting for Admin & Blocker accounts
INSERT INTO settings (key, value, description)
VALUES
    ('admin_blocker_inactivity_minutes', '15', 'Minutes of inactivity before Admin and Blocker sessions automatically log out')
ON CONFLICT (key) DO NOTHING;

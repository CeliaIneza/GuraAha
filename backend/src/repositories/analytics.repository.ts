import { db } from "../config/database";

export interface TrackEventInput {
  visitorId: string;
  sessionId: string;
  userId?: string | null;
  userRole?: string | null;
  eventType?: string;
  path: string;
  pageTitle?: string | null;
  referrer?: string | null;
  listingId?: string | null;
  deviceType?: string | null;
  metadata?: Record<string, any>;
}

export class AnalyticsRepository {
  async track(input: TrackEventInput) {
    const cleanListingId =
      input.listingId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.listingId)
        ? input.listingId
        : null;

    await db.query(
      `
      INSERT INTO analytics_events (
        visitor_id, session_id, user_id, user_role,
        event_type, path, page_title, referrer,
        listing_id, device_type, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb)
      `,
      [
        String(input.visitorId).slice(0, 120),
        String(input.sessionId).slice(0, 120),
        input.userId || null,
        input.userRole ? String(input.userRole).slice(0, 30) : null,
        String(input.eventType || "page_view").slice(0, 50),
        String(input.path || "/").slice(0, 255),
        input.pageTitle ? String(input.pageTitle).slice(0, 255) : null,
        input.referrer ? String(input.referrer).slice(0, 500) : null,
        cleanListingId,
        String(input.deviceType || "desktop").slice(0, 30),
        JSON.stringify(input.metadata || {}),
      ]
    );
  }

  async getDashboardAnalytics(days = 30) {
    const windowDays = Math.min(365, Math.max(1, Number(days) || 30));

    const [
      userSummaryRes,
      trafficSummaryRes,
      dailySeriesRes,
      topPagesRes,
      topListingsRes,
      deviceSplitRes,
      recentActivityRes,
      registeredUsersRes,
    ] = await Promise.all([
      db.query(
        `
        SELECT
          COUNT(*)::int AS total_users,
          COUNT(*) FILTER (WHERE r.name = 'USER')::int AS buyers_count,
          COUNT(*) FILTER (WHERE r.name = 'BLOCKER')::int AS blockers_count,
          COUNT(*) FILTER (WHERE r.name = 'ADMIN')::int AS admins_count,
          COUNT(*) FILTER (WHERE u.created_at >= NOW() - ($1::int * INTERVAL '1 day'))::int AS new_users_period,
          COUNT(*) FILTER (WHERE u.last_login_at >= NOW() - ($1::int * INTERVAL '1 day'))::int AS active_logged_users_period,
          (
            SELECT COUNT(DISTINCT p.user_id)::int
            FROM payments p
            WHERE p.status IN ('COMPLETED', 'PAID', 'SUCCESSFUL')
          ) AS paying_users_count,
          (
            SELECT COUNT(*)::int
            FROM alert_subscriptions
            WHERE is_active = TRUE
          ) AS alert_subscribers_count
        FROM users u
        INNER JOIN roles r ON r.id = u.role_id
        `,
        [windowDays]
      ),
      db.query(
        `
        SELECT
          COUNT(DISTINCT visitor_id)::int AS total_unique_visitors,
          COUNT(DISTINCT visitor_id) FILTER (WHERE created_at >= NOW() - ($1::int * INTERVAL '1 day'))::int AS period_unique_visitors,
          COUNT(DISTINCT visitor_id) FILTER (WHERE created_at >= NOW() - INTERVAL '1 day')::int AS today_unique_visitors,
          COUNT(DISTINCT session_id) FILTER (WHERE created_at >= NOW() - ($1::int * INTERVAL '1 day'))::int AS period_sessions,
          COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS total_page_views,
          COUNT(*) FILTER (WHERE event_type = 'page_view' AND created_at >= NOW() - ($1::int * INTERVAL '1 day'))::int AS period_page_views,
          COUNT(*) FILTER (WHERE event_type = 'page_view' AND created_at >= NOW() - INTERVAL '1 day')::int AS today_page_views,
          COUNT(*) FILTER (WHERE event_type = 'page_view' AND user_id IS NULL AND created_at >= NOW() - ($1::int * INTERVAL '1 day'))::int AS guest_page_views,
          COUNT(*) FILTER (WHERE event_type = 'page_view' AND user_id IS NOT NULL AND created_at >= NOW() - ($1::int * INTERVAL '1 day'))::int AS member_page_views,
          COUNT(*) FILTER (WHERE event_type = 'listing_view' AND created_at >= NOW() - ($1::int * INTERVAL '1 day'))::int AS period_listing_views,
          COUNT(*) FILTER (WHERE event_type = 'search' AND created_at >= NOW() - ($1::int * INTERVAL '1 day'))::int AS period_searches,
          COUNT(*) FILTER (WHERE event_type = 'unlock_attempt' AND created_at >= NOW() - ($1::int * INTERVAL '1 day'))::int AS period_unlock_attempts
        FROM analytics_events
        `,
        [windowDays]
      ),
      db.query(
        `
        WITH days AS (
          SELECT generate_series(
            DATE_TRUNC('day', NOW() - (($1::int - 1) * INTERVAL '1 day')),
            DATE_TRUNC('day', NOW()),
            INTERVAL '1 day'
          )::date AS day
        )
        SELECT
          TO_CHAR(d.day, 'YYYY-MM-DD') AS date,
          TO_CHAR(d.day, 'Mon DD') AS label,
          COALESCE(COUNT(DISTINCT ae.visitor_id), 0)::int AS visitors,
          COALESCE(COUNT(*) FILTER (WHERE ae.event_type = 'page_view'), 0)::int AS page_views,
          COALESCE(COUNT(*) FILTER (WHERE ae.event_type = 'listing_view'), 0)::int AS listing_views,
          COALESCE(COUNT(*) FILTER (WHERE ae.event_type = 'unlock_attempt'), 0)::int AS unlock_attempts
        FROM days d
        LEFT JOIN analytics_events ae ON DATE_TRUNC('day', ae.created_at)::date = d.day
        GROUP BY d.day
        ORDER BY d.day ASC
        `,
        [Math.min(30, windowDays)]
      ),
      db.query(
        `
        SELECT
          path,
          COUNT(*)::int AS views,
          COUNT(DISTINCT visitor_id)::int AS unique_visitors
        FROM analytics_events
        WHERE event_type = 'page_view'
          AND created_at >= NOW() - ($1::int * INTERVAL '1 day')
        GROUP BY path
        ORDER BY views DESC
        LIMIT 12
        `,
        [windowDays]
      ),
      db.query(
        `
        SELECT
          l.id,
          COALESCE(l.title_en, l.title_rw, l.title_fr, 'Listing') AS title,
          l.price_rwf,
          l.deal,
          COUNT(*)::int AS views,
          COUNT(DISTINCT ae.visitor_id)::int AS unique_visitors,
          (SELECT COUNT(*)::int FROM contact_unlocks cu WHERE cu.listing_id = l.id) AS unlock_count
        FROM analytics_events ae
        INNER JOIN listings l ON l.id = ae.listing_id
        WHERE ae.event_type = 'listing_view'
          AND ae.created_at >= NOW() - ($1::int * INTERVAL '1 day')
        GROUP BY l.id, l.title_en, l.title_rw, l.title_fr, l.price_rwf, l.deal
        ORDER BY views DESC
        LIMIT 10
        `,
        [windowDays]
      ),
      db.query(
        `
        SELECT
          COALESCE(NULLIF(device_type, ''), 'desktop') AS device_type,
          COUNT(DISTINCT visitor_id)::int AS visitors,
          COUNT(*)::int AS events
        FROM analytics_events
        WHERE created_at >= NOW() - ($1::int * INTERVAL '1 day')
        GROUP BY COALESCE(NULLIF(device_type, ''), 'desktop')
        ORDER BY events DESC
        `,
        [windowDays]
      ),
      db.query(
        `
        SELECT
          ae.id,
          ae.visitor_id,
          ae.session_id,
          ae.user_id,
          ae.user_role,
          ae.event_type,
          ae.path,
          ae.page_title,
          ae.device_type,
          ae.listing_id,
          ae.metadata,
          ae.created_at,
          u.first_name,
          u.last_name,
          u.username,
          COALESCE(l.title_en, l.title_rw, l.title_fr) AS listing_title
        FROM analytics_events ae
        LEFT JOIN users u ON u.id = ae.user_id
        LEFT JOIN listings l ON l.id = ae.listing_id
        ORDER BY ae.created_at DESC
        LIMIT 50
        `
      ),
      db.query(
        `
        SELECT
          u.id,
          u.first_name,
          u.last_name,
          u.username,
          u.phone,
          u.email,
          r.name AS role,
          u.status,
          u.last_login_at,
          u.created_at,
          (
            SELECT COUNT(*)::int
            FROM payments p
            WHERE p.user_id = u.id AND p.status IN ('COMPLETED', 'PAID', 'SUCCESSFUL')
          ) AS paid_payments_count,
          (
            SELECT COALESCE(SUM(p.amount_rwf), 0)::bigint
            FROM payments p
            WHERE p.user_id = u.id AND p.status IN ('COMPLETED', 'PAID', 'SUCCESSFUL')
          ) AS total_spent_rwf,
          (
            SELECT COUNT(*)::int
            FROM analytics_events ae
            WHERE ae.user_id = u.id AND ae.event_type = 'page_view'
          ) AS page_views_count
        FROM users u
        INNER JOIN roles r ON r.id = u.role_id
        ORDER BY u.created_at DESC
        LIMIT 200
        `
      ),
    ]);

    const t = trafficSummaryRes.rows[0] || {};
    const avgPagesPerSession =
      t.period_sessions > 0
        ? Number((Number(t.period_page_views || 0) / Number(t.period_sessions)).toFixed(1))
        : 0;

    return {
      windowDays,
      users: userSummaryRes.rows[0] || {},
      traffic: {
        ...t,
        avg_pages_per_session: avgPagesPerSession,
      },
      dailySeries: dailySeriesRes.rows,
      topPages: topPagesRes.rows,
      topListings: topListingsRes.rows,
      devices: deviceSplitRes.rows,
      recentActivity: recentActivityRes.rows,
      registeredUsers: registeredUsersRes.rows,
    };
  }
}

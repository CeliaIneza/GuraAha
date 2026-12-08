import { db } from "../config/database";

type QueryExecutor = { query: typeof db.query };

export interface AlertSubscriptionRow {
  id: string;
  user_id: string | null;
  subscriber_name?: string | null;
  phone: string | null;
  email: string | null;
  topics: string[];
  districts: string[] | null;
  channels: string[];
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface UpsertAlertSubscriptionInput {
  userId?: string | null;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  topics?: string[];
  districts?: string[] | null;
  channels?: string[];
}

const ALERT_SUBSCRIPTION_COLUMNS = `
  id, user_id, subscriber_name, phone, email, topics, districts, channels, is_active, created_at, updated_at
`;

export class AlertSubscriptionRepository {
  async upsert(input: UpsertAlertSubscriptionInput, executor: QueryExecutor = db): Promise<AlertSubscriptionRow> {
    const cleanPhone = input.phone && input.phone.trim() ? input.phone.trim() : null;
    const cleanEmail = input.email && input.email.trim() ? input.email.trim().toLowerCase() : null;
    const cleanName = input.name && input.name.trim() ? input.name.trim() : null;
    const topics =
      input.topics && input.topics.length > 0
        ? input.topics
        : ['Land & plots', 'Construction', 'Auctions', 'VIP deals'];
    const channels =
      input.channels && input.channels.length > 0 ? input.channels : ['IN_APP', 'EMAIL', 'WHATSAPP'];

    if (cleanPhone) {
      const result = await executor.query(
        `
        INSERT INTO alert_subscriptions (user_id, subscriber_name, phone, email, topics, districts, channels, is_active, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, NOW())
        ON CONFLICT (phone) DO UPDATE
        SET
          user_id = COALESCE(EXCLUDED.user_id, alert_subscriptions.user_id),
          subscriber_name = COALESCE(EXCLUDED.subscriber_name, alert_subscriptions.subscriber_name),
          email = COALESCE(EXCLUDED.email, alert_subscriptions.email),
          topics = EXCLUDED.topics,
          districts = EXCLUDED.districts,
          channels = EXCLUDED.channels,
          is_active = TRUE,
          updated_at = NOW()
        RETURNING ${ALERT_SUBSCRIPTION_COLUMNS}
        `,
        [
          input.userId ?? null,
          cleanName,
          cleanPhone,
          cleanEmail,
          topics,
          input.districts ?? null,
          channels,
        ]
      );
      return result.rows[0];
    }

    if (cleanEmail) {
      const existing = await executor.query(
        `SELECT id FROM alert_subscriptions WHERE LOWER(email) = LOWER($1) LIMIT 1`,
        [cleanEmail]
      );
      if (existing.rows[0]) {
        const updated = await executor.query(
          `
          UPDATE alert_subscriptions
          SET
            user_id = COALESCE($1, user_id),
            subscriber_name = COALESCE($2, subscriber_name),
            topics = $3,
            districts = $4,
            channels = $5,
            is_active = TRUE,
            updated_at = NOW()
          WHERE id = $6
          RETURNING ${ALERT_SUBSCRIPTION_COLUMNS}
          `,
          [input.userId ?? null, cleanName, topics, input.districts ?? null, channels, existing.rows[0].id]
        );
        return updated.rows[0];
      }

      const inserted = await executor.query(
        `
        INSERT INTO alert_subscriptions (user_id, subscriber_name, phone, email, topics, districts, channels, is_active, updated_at)
        VALUES ($1, $2, NULL, $3, $4, $5, $6, TRUE, NOW())
        RETURNING ${ALERT_SUBSCRIPTION_COLUMNS}
        `,
        [input.userId ?? null, cleanName, cleanEmail, topics, input.districts ?? null, channels]
      );
      return inserted.rows[0];
    }

    throw new Error("A valid phone number or email address is required.");
  }

  async findByPhone(phone: string, executor: QueryExecutor = db): Promise<AlertSubscriptionRow | null> {
    const result = await executor.query(
      `SELECT ${ALERT_SUBSCRIPTION_COLUMNS} FROM alert_subscriptions WHERE phone = $1`,
      [phone]
    );
    return result.rows[0] ?? null;
  }

  async findByUserId(userId: string, executor: QueryExecutor = db): Promise<AlertSubscriptionRow | null> {
    const result = await executor.query(
      `SELECT ${ALERT_SUBSCRIPTION_COLUMNS} FROM alert_subscriptions WHERE user_id = $1`,
      [userId]
    );
    return result.rows[0] ?? null;
  }

  async findMatchingSubscribers(
    topic?: string | null,
    districts?: string[] | null,
    executor: QueryExecutor = db
  ): Promise<AlertSubscriptionRow[]> {
    const params: unknown[] = [];
    const conditions: string[] = [`a.is_active = TRUE`];

    if (topic && topic.trim()) {
      params.push(topic.trim());
      conditions.push(`($${params.length} = ANY(a.topics) OR cardinality(a.topics) = 0)`);
    }

    const cleanDistricts = (districts || []).filter(
      (d) => d && !String(d).toLowerCase().includes('all of rwanda') && !String(d).toLowerCase().includes('all rwanda')
    );
    if (cleanDistricts.length > 0) {
      params.push(cleanDistricts);
      conditions.push(
        `(a.districts IS NULL OR cardinality(a.districts) = 0 OR a.districts && $${params.length}::text[])`
      );
    }

    const result = await executor.query(
      `
      SELECT
        a.id,
        a.user_id,
        COALESCE(a.subscriber_name, NULLIF(CONCAT_WS(' ', u.first_name, u.last_name), '')) AS subscriber_name,
        COALESCE(a.phone, u.phone) AS phone,
        COALESCE(a.email, u.email) AS email,
        a.topics,
        a.districts,
        a.channels,
        a.is_active,
        a.created_at,
        a.updated_at
      FROM alert_subscriptions a
      LEFT JOIN users u ON u.id = a.user_id OR (a.phone IS NOT NULL AND u.phone = a.phone)
      WHERE ${conditions.join(' AND ')}
      `,
      params
    );
    return result.rows;
  }

  async deactivate(phone: string, executor: QueryExecutor = db): Promise<boolean> {
    const result = await executor.query(
      `
      UPDATE alert_subscriptions
      SET is_active = FALSE, updated_at = NOW()
      WHERE phone = $1
      `,
      [phone]
    );
    return (result.rowCount ?? 0) > 0;
  }
}

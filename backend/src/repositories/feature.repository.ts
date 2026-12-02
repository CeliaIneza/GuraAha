import { db } from '../config/database';

function slugifyFeature(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export class FeatureRepository {
  async findAll(includeInactive = false) {
    const whereClause = includeInactive ? '' : 'WHERE is_active = TRUE';
    const { rows } = await db.query(
      `
      SELECT id, slug, name_en, name_rw, name_fr, icon, sort_order, is_active, created_at, updated_at
      FROM property_features
      ${whereClause}
      ORDER BY sort_order ASC, name_en ASC
      `
    );
    return rows;
  }

  async create(input: {
    nameEn: string;
    nameRw?: string;
    nameFr?: string;
    icon?: string;
    sortOrder?: number;
    isActive?: boolean;
  }) {
    const cleanEn = input.nameEn.trim();
    const slug = slugifyFeature(cleanEn) || `feature-${Date.now()}`;
    const { rows } = await db.query(
      `
      INSERT INTO property_features (slug, name_en, name_rw, name_fr, icon, sort_order, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (slug) DO UPDATE
      SET
        name_en = EXCLUDED.name_en,
        name_rw = EXCLUDED.name_rw,
        name_fr = EXCLUDED.name_fr,
        icon = COALESCE(EXCLUDED.icon, property_features.icon),
        is_active = EXCLUDED.is_active,
        updated_at = NOW()
      RETURNING *
      `,
      [
        slug,
        cleanEn,
        (input.nameRw || cleanEn).trim(),
        (input.nameFr || cleanEn).trim(),
        input.icon || 'check',
        input.sortOrder ?? 50,
        input.isActive !== undefined ? Boolean(input.isActive) : true,
      ]
    );
    return rows[0];
  }

  async update(
    id: string,
    input: {
      nameEn?: string;
      nameRw?: string;
      nameFr?: string;
      icon?: string;
      sortOrder?: number;
      isActive?: boolean;
    }
  ) {
    const { rows } = await db.query(
      `
      UPDATE property_features
      SET
        name_en = COALESCE($1, name_en),
        name_rw = COALESCE($2, name_rw),
        name_fr = COALESCE($3, name_fr),
        icon = COALESCE($4, icon),
        sort_order = COALESCE($5, sort_order),
        is_active = COALESCE($6, is_active),
        updated_at = NOW()
      WHERE id = $7
      RETURNING *
      `,
      [
        input.nameEn ? input.nameEn.trim() : null,
        input.nameRw ? input.nameRw.trim() : null,
        input.nameFr ? input.nameFr.trim() : null,
        input.icon ?? null,
        input.sortOrder ?? null,
        input.isActive !== undefined ? Boolean(input.isActive) : null,
        id,
      ]
    );
    return rows[0] ?? null;
  }

  async delete(id: string) {
    const { rows } = await db.query(
      `DELETE FROM property_features WHERE id = $1 RETURNING *`,
      [id]
    );
    return rows[0] ?? null;
  }
}

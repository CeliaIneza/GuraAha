import { Request, Response } from 'express';
import { FeatureRepository } from '../repositories/feature.repository';
import { db } from '../config/database';

export class FeatureController {
  constructor(private readonly featureRepository = new FeatureRepository()) {}

  getAll = async (req: Request, res: Response) => {
    try {
      const includeInactive = req.query.includeInactive === 'true';
      const features = await this.featureRepository.findAll(includeInactive);
      return res.status(200).json({ data: features });
    } catch (error) {
      return res.status(500).json({
        message: error instanceof Error ? error.message : 'Failed to fetch property features',
      });
    }
  };

  create = async (req: Request, res: Response) => {
    try {
      const { nameEn, nameRw, nameFr, icon, sortOrder, isActive } = req.body || {};
      if (!nameEn || !String(nameEn).trim()) {
        return res.status(400).json({ message: 'Feature English name is required' });
      }
      const feature = await this.featureRepository.create({
        nameEn,
        nameRw,
        nameFr,
        icon,
        sortOrder,
        isActive,
      });

      await db
        .query(`INSERT INTO audit_logs (actor_id, action) VALUES ($1, $2)`, [
          req.user?.id ?? null,
          `✨ Feature "${feature.name_en}" created/updated`,
        ])
        .catch(() => {});

      return res.status(201).json({ message: 'Property feature saved', data: feature });
    } catch (error) {
      return res.status(400).json({
        message: error instanceof Error ? error.message : 'Failed to create property feature',
      });
    }
  };

  update = async (req: Request, res: Response) => {
    try {
      const updated = await this.featureRepository.update(
        String(req.params.id),
        req.body || {}
      );
      if (!updated) {
        return res.status(404).json({ message: 'Feature not found' });
      }
      await db
        .query(`INSERT INTO audit_logs (actor_id, action) VALUES ($1, $2)`, [
          req.user?.id ?? null,
          `💾 Feature "${updated.name_en}" updated`,
        ])
        .catch(() => {});
      return res.status(200).json({ message: 'Property feature updated', data: updated });
    } catch (error) {
      return res.status(400).json({
        message: error instanceof Error ? error.message : 'Failed to update property feature',
      });
    }
  };

  delete = async (req: Request, res: Response) => {
    try {
      const deleted = await this.featureRepository.delete(String(req.params.id));
      if (!deleted) {
        return res.status(404).json({ message: 'Feature not found' });
      }
      await db
        .query(`INSERT INTO audit_logs (actor_id, action) VALUES ($1, $2)`, [
          req.user?.id ?? null,
          `🗑 Feature "${deleted.name_en}" deleted`,
        ])
        .catch(() => {});
      return res.status(200).json({ message: 'Property feature deleted', data: deleted });
    } catch (error) {
      return res.status(400).json({
        message: error instanceof Error ? error.message : 'Failed to delete property feature',
      });
    }
  };
}

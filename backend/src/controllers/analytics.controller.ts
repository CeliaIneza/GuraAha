import { Request, Response } from "express";
import { AnalyticsRepository } from "../repositories/analytics.repository";

function detectDevice(userAgent = "", explicitDevice?: string): string {
  if (explicitDevice && ["mobile", "tablet", "desktop"].includes(explicitDevice.toLowerCase())) {
    return explicitDevice.toLowerCase();
  }
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return "mobile";
  return "desktop";
}

export class AnalyticsController {
  constructor(private readonly analyticsRepository = new AnalyticsRepository()) {}

  track = async (req: Request, res: Response) => {
    try {
      const {
        visitorId,
        sessionId,
        eventType,
        path,
        pageTitle,
        referrer,
        listingId,
        deviceType,
        metadata,
      } = req.body || {};

      if (!visitorId || !sessionId || !path) {
        return res.status(400).json({ message: "visitorId, sessionId, and path are required" });
      }

      const detectedDevice = detectDevice(req.headers["user-agent"] || "", deviceType);

      await this.analyticsRepository.track({
        visitorId: String(visitorId),
        sessionId: String(sessionId),
        userId: req.user?.id || null,
        userRole: req.user?.role || null,
        eventType: eventType ? String(eventType) : "page_view",
        path: String(path),
        pageTitle: pageTitle ? String(pageTitle) : null,
        referrer: referrer ? String(referrer) : (req.headers.referer || null),
        listingId: listingId ? String(listingId) : null,
        deviceType: detectedDevice,
        metadata: metadata && typeof metadata === "object" ? metadata : {},
      });

      return res.status(201).json({ ok: true });
    } catch (error) {
      return res.status(500).json({
        message: error instanceof Error ? error.message : "Failed to track event",
      });
    }
  };

  getAdminAnalytics = async (req: Request, res: Response) => {
    try {
      const days = req.query.days ? Number(req.query.days) : 30;
      const data = await this.analyticsRepository.getDashboardAnalytics(days);
      return res.status(200).json({ data });
    } catch (error) {
      return res.status(500).json({
        message: error instanceof Error ? error.message : "Failed to retrieve analytics",
      });
    }
  };
}

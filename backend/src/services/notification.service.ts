import { NotificationRepository, CreateNotificationInput, NotificationRow } from "../repositories/notification.repository";
import { AlertSubscriptionRepository } from "../repositories/alert-subscription.repository";
import { SubscriptionRepository } from "../repositories/subscription.repository";
import { EmailService } from "./email.service";
// TODO (future): Uncomment to re-enable WhatsApp alerts
// import { WhatsAppService } from "./whatsapp.service";
import { env } from "../config/env";
import { db } from "../config/database";

export interface AlertDispatchSummary {
  notificationsSent: number;
  recipientCount: number;
  emailsSent: number;
  emailsFailed: number;
  emailConfigured: boolean;
  whatsappSent: number;
  whatsappFailed: number;
  whatsappConfigured: boolean;
  whatsappProvider: string;
  whatsappError?: string;
}

export class NotificationService {
  constructor(
    private readonly notificationRepository: NotificationRepository = new NotificationRepository(),
    private readonly alertSubscriptionRepository: AlertSubscriptionRepository = new AlertSubscriptionRepository(),
    private readonly subscriptionRepository: SubscriptionRepository = new SubscriptionRepository(),
    private readonly emailService: EmailService = new EmailService()
    // TODO (future): Uncomment to re-enable WhatsApp alerts
    // private readonly whatsappService: WhatsAppService = new WhatsAppService()
  ) {}

  async getUserNotifications(userId: string, limit: number = 20, offset: number = 0): Promise<NotificationRow[]> {
    return this.notificationRepository.findByUserId(userId, limit, offset);
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.notificationRepository.countUnreadByUserId(userId);
  }

  async markAsRead(userId: string, notificationId: string): Promise<boolean> {
    return this.notificationRepository.markAsRead(userId, notificationId);
  }

  async markAllAsRead(userId: string): Promise<number> {
    return this.notificationRepository.markAllAsRead(userId);
  }

  async pushNotification(input: CreateNotificationInput): Promise<NotificationRow> {
    return this.notificationRepository.create(input);
  }

  private async dispatchChannels(params: {
    emails: string[];
    phones: string[];
    emailSubject: string;
    heading: string;
    emailBody: string;
    whatsappBody: string;
  }): Promise<Omit<AlertDispatchSummary, 'notificationsSent' | 'recipientCount'>> {
    const emailConfigured = Boolean(env.EMAIL_HOST_USER && env.EMAIL_HOST_PASSWORD);
    const uniqueEmails = Array.from(new Set(params.emails.map((e) => e.trim().toLowerCase()).filter(Boolean)));

    let emailsSent = 0;
    let emailsFailed = 0;
    if (uniqueEmails.length > 0 && emailConfigured) {
      const emailRes = await this.emailService.sendBulkAlertEmails(
        uniqueEmails,
        params.emailSubject,
        params.heading,
        params.emailBody
      );
      emailsSent = emailRes.sent;
      emailsFailed = Math.max(0, emailRes.total - emailRes.sent);
    } else if (uniqueEmails.length > 0) {
      emailsFailed = uniqueEmails.length;
    }

    // TODO (future): Uncomment to re-enable WhatsApp bulk alerts
    // const waResult = await this.whatsappService.sendBulkMessages(params.phones, params.whatsappBody);

    return {
      emailsSent,
      emailsFailed,
      emailConfigured,
      whatsappSent: 0,
      whatsappFailed: 0,
      whatsappConfigured: false,
      whatsappProvider: 'disabled',
    };
  }

  async fanOutVipDealAlert(deal: {
    listingId: string;
    title: string;
    district?: string;
    discountPercent?: number;
    priceRwf: number;
    daysLeft?: number;
  }): Promise<AlertDispatchSummary> {
    const summary = `${deal.title} is listed ${deal.discountPercent ? `${deal.discountPercent}% below market` : 'at exclusive VIP pricing'}. Early access for ${deal.daysLeft ?? 7} days.`;
    const listingUrl = `${(env.FRONTEND_URL || 'https://guraaha.com').replace(/\/+$/, '')}/listing/${deal.listingId}`;

    // 1. Broadcast in-app notification (visible on Updates page & notifications API)
    await this.notificationRepository.create({
      userId: null,
      icon: '⭐',
      title: `New VIP Deal${deal.district ? ` in ${deal.district}` : ''}`,
      summary,
      actionType: 'VIP_DEAL',
      actionId: deal.listingId,
    });

    // 2. Collect BOTH active VIP_ROOM paying subscribers AND matching alert_subscriptions
    const [vipSubs, alertSubs] = await Promise.all([
      this.subscriptionRepository.findActiveSubscribersWithUsers('VIP_ROOM'),
      this.alertSubscriptionRepository.findMatchingSubscribers(
        'VIP deals',
        deal.district ? [deal.district] : undefined
      ),
    ]);

    const emailSet = new Set<string>();
    const phoneSet = new Set<string>();
    const recipientUserIds = new Set<string>();

    for (const sub of vipSubs) {
      const distPref = String(sub.alert_districts || '').trim();
      const matchesDistrict =
        !deal.district ||
        !distPref ||
        distPref.toLowerCase().includes('all') ||
        distPref.toLowerCase().includes(deal.district.toLowerCase());
      if (!matchesDistrict) continue;
      if (sub.email) emailSet.add(String(sub.email).trim().toLowerCase());
      if (sub.phone) phoneSet.add(String(sub.phone).trim());
      if (sub.user_id) recipientUserIds.add(String(sub.user_id));
    }

    for (const sub of alertSubs) {
      const channels = Array.isArray(sub.channels) ? sub.channels.map((c) => c.toUpperCase()) : [];
      if (sub.email && (channels.length === 0 || channels.includes('EMAIL') || channels.includes('IN_APP'))) {
        emailSet.add(String(sub.email).trim().toLowerCase());
      }
      if (sub.phone && (channels.length === 0 || channels.includes('WHATSAPP') || channels.includes('SMS'))) {
        phoneSet.add(String(sub.phone).trim());
      }
      if (sub.user_id) recipientUserIds.add(String(sub.user_id));
    }

    const title = `New VIP Deal${deal.district ? ` in ${deal.district}` : ''}: ${deal.title}`;
    const emailBody = `${deal.title} (${deal.priceRwf.toLocaleString()} RWF) is now available in the Guraaha VIP Room. ${summary}`;
    const whatsappBody = `⭐ *Guraaha VIP Deal*\n${title}\nPrice: ${deal.priceRwf.toLocaleString()} RWF\n${summary}\nView: ${listingUrl}`;

    const metrics = await this.dispatchChannels({
      emails: Array.from(emailSet),
      phones: Array.from(phoneSet),
      emailSubject: `[Guraaha VIP] ${title}`,
      heading: title,
      emailBody,
      whatsappBody,
    });

    const recipientCount = Math.max(emailSet.size, phoneSet.size, recipientUserIds.size);

    return {
      notificationsSent: 1 + recipientUserIds.size,
      recipientCount,
      ...metrics,
    };
  }

  async dispatchArticleNotification(article: {
    id: string;
    topic?: string | null;
    title_en?: string | null;
    title_rw?: string | null;
    title_fr?: string | null;
    summary: string;
    audience?: string | null;
    target_districts?: string[] | null;
  }): Promise<AlertDispatchSummary> {
    const headline = article.title_en || article.title_rw || article.title_fr || 'Market Update';
    const icon = String(article.topic || '').toLowerCase().includes('vip')
      ? '⭐'
      : String(article.topic || '').toLowerCase().includes('auction')
      ? '🔨'
      : '📰';

    // 1. In-app notification row
    await this.notificationRepository.create({
      userId: null,
      icon,
      title: headline,
      summary: article.summary,
      actionType: 'NEWS',
      actionId: article.id,
    });

    // 2. Collect audience recipients
    const audience = String(article.audience || 'Everyone').toLowerCase();
    const districts = Array.isArray(article.target_districts) ? article.target_districts : [];

    const emailSet = new Set<string>();
    const phoneSet = new Set<string>();

    if (audience.includes('vip')) {
      const [vipSubs, alertSubs] = await Promise.all([
        this.subscriptionRepository.findActiveSubscribersWithUsers('VIP_ROOM'),
        this.alertSubscriptionRepository.findMatchingSubscribers('VIP deals', districts),
      ]);
      for (const s of [...vipSubs, ...alertSubs]) {
        if (s.email) emailSet.add(String(s.email).trim().toLowerCase());
        if (s.phone) phoneSet.add(String(s.phone).trim());
      }
    } else if (audience.includes('broker') || audience.includes('blocker')) {
      const { rows } = await db.query(
        `SELECT u.email, u.phone FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.name = 'BLOCKER' AND u.status = 'ACTIVE'`
      );
      for (const u of rows) {
        if (u.email) emailSet.add(String(u.email).trim().toLowerCase());
        if (u.phone) phoneSet.add(String(u.phone).trim());
      }
    } else if (audience.includes('alert')) {
      const alertSubs = await this.alertSubscriptionRepository.findMatchingSubscribers(null, districts);
      for (const s of alertSubs) {
        if (s.email) emailSet.add(String(s.email).trim().toLowerCase());
        if (s.phone) phoneSet.add(String(s.phone).trim());
      }
    } else {
      // Everyone: active alert subscribers + all active users with email/phone
      const [alertSubs, usersRes] = await Promise.all([
        this.alertSubscriptionRepository.findMatchingSubscribers(null, districts),
        db.query(`SELECT email, phone FROM users WHERE status = 'ACTIVE'`),
      ]);
      for (const s of [...alertSubs, ...usersRes.rows]) {
        if (s.email) emailSet.add(String(s.email).trim().toLowerCase());
        if (s.phone) phoneSet.add(String(s.phone).trim());
      }
    }

    const articleUrl = `${(env.FRONTEND_URL || 'https://guraaha.com').replace(/\/+$/, '')}/updates/${article.id}`;
    const whatsappBody = `${icon} *Guraaha Update*: ${headline}\n\n${article.summary}\nRead more: ${articleUrl}`;

    const metrics = await this.dispatchChannels({
      emails: Array.from(emailSet),
      phones: Array.from(phoneSet),
      emailSubject: `[Guraaha] ${headline}`,
      heading: headline,
      emailBody: article.summary,
      whatsappBody,
    });

    return {
      notificationsSent: 1,
      recipientCount: Math.max(emailSet.size, phoneSet.size),
      ...metrics,
    };
  }
}

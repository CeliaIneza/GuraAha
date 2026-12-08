import { NewsRepository, CreateNewsArticleInput, NewsArticleRow } from "../repositories/news.repository";
import { NotificationRepository } from "../repositories/notification.repository";
import { AlertSubscriptionRepository } from "../repositories/alert-subscription.repository";
import { EmailService } from "./email.service";
// TODO (future): Uncomment to re-enable WhatsApp alerts
// import { WhatsAppService } from "./whatsapp.service";

export interface PublishAndNotifyInput {
  topic: string;
  titleRw?: string | null;
  titleEn?: string | null;
  titleFr?: string | null;
  summary: string;
  bodyRw?: string | null;
  bodyEn?: string | null;
  bodyFr?: string | null;
  imageUrl?: string | null;
  readTime?: string;
  targetDistricts?: string[] | null;
  channels?: string[]; // ['IN_APP', 'EMAIL', 'NEWS_PAGE'] (future: 'WHATSAPP')
  audience?: 'Everyone' | 'Alert subscribers only' | 'VIP subscribers only' | 'Blockers only' | 'Brokers only';
}

export class NewsService {
  constructor(
    private readonly newsRepository: NewsRepository = new NewsRepository(),
    private readonly notificationRepository: NotificationRepository = new NotificationRepository(),
    private readonly alertSubscriptionRepository: AlertSubscriptionRepository = new AlertSubscriptionRepository(),
    private readonly emailService: EmailService = new EmailService()
    // TODO (future): Uncomment to re-enable WhatsApp alerts
    // private readonly whatsappService: WhatsAppService = new WhatsAppService()
  ) {}

  async getPublishedArticles(filters: { topic?: string; district?: string; page?: number; limit?: number }) {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(50, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    const [articles, total] = await Promise.all([
      this.newsRepository.findPublished({ topic: filters.topic, district: filters.district, limit, offset }),
      this.newsRepository.countPublished({ topic: filters.topic, district: filters.district }),
    ]);

    return {
      data: articles,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getArticleById(id: string): Promise<NewsArticleRow> {
    const article = await this.newsRepository.findById(id);
    if (!article || !article.is_published) {
      throw new Error(`Article not found`);
    }
    return article;
  }

  async adminPublishAndNotify(input: PublishAndNotifyInput): Promise<{
    article: NewsArticleRow;
    inAppNotified: boolean;
    emailRecipientsCount: number;
    whatsappSent: number;
    whatsappConfigured: boolean;
  }> {
    const article = await this.newsRepository.create({
      topic: input.topic,
      titleRw: input.titleRw,
      titleEn: input.titleEn,
      titleFr: input.titleFr,
      summary: input.summary,
      bodyRw: input.bodyRw,
      bodyEn: input.bodyEn,
      bodyFr: input.bodyFr,
      imageUrl: input.imageUrl,
      readTime: input.readTime ?? '3 min',
      targetDistricts: input.targetDistricts,
      isPublished: true,
    });

    const channels = input.channels ?? ['IN_APP', 'EMAIL', 'NEWS_PAGE'];
    let inAppNotified = false;
    let emailRecipientsCount = 0;
    const whatsappSent = 0;

    if (channels.includes('IN_APP')) {
      const headline = input.titleEn || input.titleRw || input.titleFr || input.summary;
      let icon = '📰';
      if (input.topic.includes('VIP')) icon = '⭐';
      else if (input.topic.includes('Auction') || input.topic.includes('Cyamunara')) icon = '🔨';
      else if (input.topic.includes('Plot') || input.topic.includes('Land')) icon = '📍';

      await this.notificationRepository.create({
        userId: null,
        icon,
        title: headline,
        summary: input.summary,
        actionType: 'ARTICLE',
        actionId: article.id,
      });
      inAppNotified = true;
    }

    if (channels.includes('EMAIL')) {
      const subscribers = await this.alertSubscriptionRepository.findMatchingSubscribers(
        input.topic,
        input.targetDistricts
      );

      const emails = subscribers
        .map((s) => s.email)
        .filter((e): e is string => Boolean(e));

      const headline = input.titleEn || input.titleRw || input.titleFr || 'Guraaha Update';
      if (emails.length > 0) {
        const res = await this.emailService.sendBulkAlertEmails(
          emails,
          `[Guraaha Alert] ${headline}`,
          headline,
          input.summary
        );
        emailRecipientsCount = res.sent;
      }

      // TODO (future): Uncomment to re-enable WhatsApp alerts for matching subscribers
      // if (channels.includes('WHATSAPP') || channels.includes('SMS')) {
      //   const phones = subscribers
      //     .map((s) => s.phone)
      //     .filter((p): p is string => Boolean(p));
      //   const waRes = await this.whatsappService.sendBulkMessages(
      //     phones,
      //     `📰 *Guraaha Update*: ${headline}\n\n${input.summary}`
      //   );
      //   whatsappSent = waRes.sent;
      // }
    }

    return {
      article,
      inAppNotified,
      emailRecipientsCount,
      whatsappSent,
      whatsappConfigured: false,
    };
  }
}

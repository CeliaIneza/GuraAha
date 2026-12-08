import { AlertSubscriptionRepository, UpsertAlertSubscriptionInput, AlertSubscriptionRow } from "../repositories/alert-subscription.repository";
import { NotificationRepository } from "../repositories/notification.repository";
import { UserRepository } from "../repositories/user.repository";
import { EmailService } from "./email.service";
// TODO (future): Uncomment to re-enable WhatsApp alerts
// import { WhatsAppService } from "./whatsapp.service";
import { normalizeInternationalPhone } from "../utils/validators";

export class AlertSubscriptionService {
  constructor(
    private readonly alertSubscriptionRepository: AlertSubscriptionRepository = new AlertSubscriptionRepository(),
    private readonly notificationRepository: NotificationRepository = new NotificationRepository(),
    private readonly emailService: EmailService = new EmailService(),
    private readonly userRepository: UserRepository = new UserRepository()
    // TODO (future): Uncomment to re-enable WhatsApp alerts
    // private readonly whatsappService: WhatsAppService = new WhatsAppService()
  ) {}

  async subscribe(input: UpsertAlertSubscriptionInput & { channel?: string }): Promise<AlertSubscriptionRow> {
    let email = input.email && input.email.trim() ? input.email.trim().toLowerCase() : null;
    if (!email && input.userId) {
      const user = await this.userRepository.findById(input.userId);
      email = user?.email ?? null;
    }

    const normalizedPhone = input.phone && input.phone.trim() ? normalizeInternationalPhone(input.phone) : null;
    const channelUpper = input.channel ? input.channel.toUpperCase() : null;
    const channels =
      input.channels && input.channels.length > 0
        ? input.channels
        : channelUpper
        ? [channelUpper, 'IN_APP']
        : ['IN_APP', 'EMAIL']; // TODO (future): Add 'WHATSAPP' back when WhatsApp alerts are enabled

    const subscription = await this.alertSubscriptionRepository.upsert({
      userId: input.userId,
      name: input.name,
      phone: normalizedPhone,
      email,
      topics: input.topics && input.topics.length > 0 ? input.topics : ['Land & plots', 'Construction', 'Auctions', 'VIP deals'],
      districts: input.districts,
      channels,
    });

    // 1. Dispatch confirmation email
    if (email) {
      const summary = `Hello${input.name ? ` ${input.name}` : ''}, you are now subscribed to Guraaha deal & market alerts for: ${subscription.topics.join(', ')}.`;
      this.emailService
        .sendAlertEmail(
          email,
          'Guraaha – Deal & Market Alerts Activated',
          'Alerts Switched On',
          summary
        )
        .catch(() => {});
    }

    // 2. TODO (future): Uncomment to dispatch WhatsApp confirmation when WhatsApp alerts are implemented
    // if (normalizedPhone && channels.includes('WHATSAPP') && this.whatsappService.isConfigured()) {
    //   this.whatsappService
    //     .sendMessage(
    //       normalizedPhone,
    //       `Guraaha Alerts activated! You will receive property & VIP deal updates for ${
    //         input.districts && input.districts.length > 0 ? input.districts.join(', ') : 'All of Rwanda'
    //       }.`
    //     )
    //     .catch(() => {});
    // }

    // 3. In-app notification if logged-in user
    if (input.userId) {
      await this.notificationRepository.create({
        userId: input.userId,
        icon: '✅',
        title: 'Alerts switched on',
        summary: `You will receive updates for ${subscription.topics.slice(0, 3).join(', ')} in selected districts.`,
        actionType: 'CUSTOM',
      });
    }

    return subscription;
  }

  async getByPhone(phone: string): Promise<AlertSubscriptionRow | null> {
    return this.alertSubscriptionRepository.findByPhone(normalizeInternationalPhone(phone) || phone);
  }

  async getByUserId(userId: string): Promise<AlertSubscriptionRow | null> {
    return this.alertSubscriptionRepository.findByUserId(userId);
  }

  async unsubscribe(phone: string): Promise<boolean> {
    return this.alertSubscriptionRepository.deactivate(normalizeInternationalPhone(phone) || phone);
  }
}

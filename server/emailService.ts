/**
 * CHENLLA Production-Safe Email Service Abstraction
 * Implements provider pluggability and prevents token disclosure.
 */

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailProvider {
  name: string;
  isAvailable(): boolean;
  sendEmail(message: EmailMessage): Promise<{ success: boolean; messageId?: string; error?: string }>;
}

export class LocalDevEmailProvider implements EmailProvider {
  name = 'local-dev';
  private outbox: Array<EmailMessage & { sentAt: string }> = [];

  isAvailable(): boolean {
    return true;
  }

  async sendEmail(message: EmailMessage): Promise<{ success: boolean; messageId: string }> {
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    // Keep bounded in-memory outbox for testing/auditing without leaking to public API
    this.outbox.push({
      ...message,
      sentAt: new Date().toISOString()
    });
    if (this.outbox.length > 50) {
      this.outbox.shift();
    }
    return { success: true, messageId };
  }

  getOutbox(): Array<EmailMessage & { sentAt: string }> {
    return [...this.outbox];
  }

  clearOutbox(): void {
    this.outbox = [];
  }
}

export class EmailService {
  private provider: EmailProvider = new LocalDevEmailProvider();

  setProvider(provider: EmailProvider): void {
    this.provider = provider;
  }

  getProviderName(): string {
    return this.provider.name;
  }

  isConfigured(): boolean {
    // In production, returns true only when external transactional provider (SMTP, SendGrid, Resend) is active
    return this.provider.name !== 'local-dev' && this.provider.isAvailable();
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
    const resetUrl = `${appUrl}/reset-password?token=${token}`;

    return this.provider.sendEmail({
      to: email,
      subject: 'CHENLLA — Password Reset Request',
      text: `Hello,\n\nA password reset request was received for your CHENLLA account.\nUse the following token or link to reset your password:\n\nToken: ${token}\nLink: ${resetUrl}\n\nThis token will expire in 30 minutes and can only be used once.\nIf you did not request this reset, please ignore this email.\n\nCHENLLA Platform Security`
    });
  }
}

export const emailService = new EmailService();

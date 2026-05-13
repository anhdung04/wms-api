import { Injectable, Logger } from "@nestjs/common";
import { createTransport, Transporter } from "nodemailer";
import { configEnv } from "~/@config/env";
import { SendMailOptionsDto } from "../../../common/constants/";

/**
 * MailService — Dịch vụ gửi email dùng chung (Global)
 *
 * Được đăng ký trong ShareModule (@Global) nên mọi module đều inject
 * trực tiếp mà không cần import thêm.
 *
 * Hai chế độ:
 *  - `sendMail(options)`    → gửi ngay lập tức (fire-and-wait)
 *  - `enqueueMail(options)` → đưa vào in-memory queue, xử lý tuần tự
 *                              (không block request, phù hợp các tác vụ
 *                               send email sau khi đã trả response)
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;
  private mailFrom: string = "";

  // ── In-memory queue ──────────────────────────────────────────────
  private queue: SendMailOptionsDto[] = [];
  private processing = false;

  constructor() {
    const { SES_HOST, SES_PORT, SES_SECURE, SES_USER, SES_PASS, SES_FROM } =
      configEnv();

    if (!SES_HOST || !SES_PORT || !SES_USER || !SES_PASS || !SES_FROM) {
      this.logger.warn(
        "⚠️  Thiếu cấu hình SMTP — MailService sẽ không gửi được email.",
      );
      return;
    }

    this.transporter = createTransport({
      host: SES_HOST,
      port: Number(SES_PORT),
      secure: SES_SECURE,
      auth: {
        user: SES_USER,
        pass: SES_PASS,
      },
    });
    this.mailFrom = SES_FROM;
  }

  // ── Public API ────────────────────────────────────────────────────

  /**
   * Gửi email trực tiếp (await).
   * Throw lỗi nếu gửi thất bại — gọi bên phía caller tự catch nếu cần.
   */
  async sendMail(options: SendMailOptionsDto): Promise<void> {
    if (!this.transporter) {
      this.logger.warn("MailService chưa được cấu hình SMTP, bỏ qua gửi mail.");
      return;
    }
    try {
      await this.transporter.sendMail({
        ...options,
        from: options.from ?? this.mailFrom,
      });
      this.logger.log(`✅ Gửi email thành công tới: ${options.to}`);
    } catch (error) {
      this.logger.error(
        `Lỗi gửi email tới ${options.to}: ${error?.message ?? error}`,
      );
      throw error;
    }
  }

  /**
   * Đưa email vào hàng đợi nội bộ, xử lý tuần tự trong background.
   * Không block request — phù hợp với fire-and-forget sau khi trả response.
   */
  enqueueMail(options: SendMailOptionsDto): void {
    this.queue.push(options);
    this.runQueue();
  }

  // ── Private ───────────────────────────────────────────────────────

  private async runQueue(): Promise<void> {
    if (this.processing) return;
    this.processing = true;
    while (this.queue.length) {
      const job = this.queue.shift()!;
      try {
        await this.sendMail(job);
      } catch {
        // Lỗi đã được log trong sendMail, tiếp tục xử lý job tiếp theo
      }
    }
    this.processing = false;
  }
}

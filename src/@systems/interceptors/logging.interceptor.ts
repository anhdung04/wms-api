import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from "@nestjs/common";
import { Observable } from "rxjs";
import { tap } from "rxjs/operators";
import { performance } from "perf_hooks";
import * as os from "os";
import axios from "axios";
import { configEnv } from "../../@config/env";

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger("PerformanceAlert");

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url, ip } = request;
    const {
      PROJECT_NAME,
      SOURCE_CODE,
      ENVIRONMENT,
      PERF_THRESHOLD_DURATION,
      PERF_THRESHOLD_MEMORY,
      PERF_THRESHOLD_CPU,
    } = configEnv();

    // Lấy thông tin định danh hệ thống từ biến môi trường
    const PROJECT = PROJECT_NAME || "ERP-PMS";
    const SOURCE = SOURCE_CODE || "ape_api";
    const ENV = ENVIRONMENT || "DEV";

    // Ngưỡng cảnh báo (Thresholds)
    const THRESHOLD_DURATION = Number(PERF_THRESHOLD_DURATION) || 1000;
    const THRESHOLD_MEMORY = Number(PERF_THRESHOLD_MEMORY) || 10;
    const THRESHOLD_CPU = Number(PERF_THRESHOLD_CPU) || 100;

    // Snapshot dữ liệu ĐẦU VÀO (Start)
    const startTime = performance.now();
    const startMemory = process.memoryUsage();
    const startCpu = process.cpuUsage();

    return next.handle().pipe(
      tap(() => {
        // Snapshot dữ liệu ĐẦU RA (End)
        const endTime = performance.now();
        const endMemory = process.memoryUsage();
        const cpuUsageDiff = process.cpuUsage(startCpu);

        // Tính toán các chỉ số chênh lệch (Execution Metrics)
        const duration = endTime - startTime;
        const memoryDiffMB =
          (endMemory.heapUsed - startMemory.heapUsed) / 1024 / 1024;
        const cpuTimeMs = (cpuUsageDiff.user + cpuUsageDiff.system) / 1000;

        // Kiểm tra điều kiện để kích hoạt cảnh báo
        if (
          duration > THRESHOLD_DURATION ||
          memoryDiffMB > THRESHOLD_MEMORY ||
          cpuTimeMs > THRESHOLD_CPU
        ) {
          const className = context.getClass().name;
          const handlerName = context.getHandler().name;
          const timestamp = new Date().toLocaleString("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh",
          });

          // Tính toán trạng thái thực tế của Pod (Real-time Status)
          const currentRSS = (endMemory.rss / 1024 / 1024).toFixed(2);
          const currentHeap = (endMemory.heapUsed / 1024 / 1024).toFixed(2);
          const podHostname = os.hostname();
          const loadAvg = os.loadavg()[0].toFixed(2);

          const logMessage =
            `🚀 *[${PROJECT}] PERFORMANCE ALERT*\n` +
            `────────────────────\n` +
            `📍 *Project:* \`${PROJECT}\` | *Env:* \`${ENV}\`\n` + // Tên dự án và môi trường triển khai (DEV/STAGING/PROD)
            `🏗 *Source:* \`${SOURCE}\`\n` + // Repo/Source code đang thực thi (dùng để truy vết code)
            `🆔 *Pod ID:* \`${podHostname}\`\n` + // Tên định danh của Pod trên EKS (dùng để kubectl logs/exec)
            `────────────────────\n` +
            `🔴 *Issue:* ${duration > THRESHOLD_DURATION ? "🐢 Slow " : ""}${memoryDiffMB > THRESHOLD_MEMORY ? "🐘 Memory " : ""}${cpuTimeMs > THRESHOLD_CPU ? "🔥 CPU " : ""}\n` +
            `🛣 *Route:* \`${method} ${url}\`\n` + // Method và Path của API bị cảnh báo
            `🧩 *Handler:* \`${className}.${handlerName}\`\n` + // Class và Function xử lý logic trong NestJS
            `────────────────────\n` +
            `📊 *Execution Metrics (Diff):*\n` +
            `• ⏱ *Time:* \`${duration.toFixed(2)}ms\` / ${THRESHOLD_DURATION}ms\n` + // TỔNG ĐỘ TRỄ (Latency): Từ lúc nhận request đến lúc trả response (gồm cả chờ DB/Network)
            `• 💾 *RAM:* \`${memoryDiffMB.toFixed(2)}MB\` / ${THRESHOLD_MEMORY}MB\n` + // CHI PHÍ RAM PHÁT SINH: Lượng bộ nhớ Heap tăng thêm để xử lý riêng request này
            `• ⚙️ *CPU:* \`${cpuTimeMs.toFixed(2)}ms\` / ${THRESHOLD_CPU}ms\n` + // CÔNG SUẤT CPU: Thời gian thực tế nhân CPU đã hoạt động để xử lý logic của request
            `────────────────────\n` +
            `📦 *Pod Real-time Status (Total):*\n` +
            `• 🏠 *Actual RAM (RSS):* \`${currentRSS} MB\`\n` + // TỔNG RAM POD ĐANG DÙNG: Tổng tài nguyên RAM thực tế Pod đang chiếm của Worker Node (đối chiếu với Limit trong K8s)
            `• 💎 *V8 Heap Used:* \`${currentHeap} MB\`\n` + // TỔNG RAM CODE CHIẾM: Tổng lượng RAM mà các Object trong code đang chiếm dụng hiện tại
            `• 📈 *System Load:* \`${loadAvg}\` (avg 1m)\n` + // TẢI HỆ THỐNG: Mức độ bận rộn trung bình của CPU Node trong 1 phút qua
            `────────────────────\n` +
            `👥 *Client IP:* \`${ip}\` | ⏰ *At:* ${timestamp}`;

          this.sendTelegramAlert(logMessage);
        }
      }),
    );
  }

  private async sendTelegramAlert(message: string) {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_GROUP_ID;
    if (!botToken || !chatId) return;

    axios
      .post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        chat_id: chatId,
        text: message,
        parse_mode: "Markdown",
      })
      .catch((err) =>
        this.logger.error(`Telegram Alert Error: ${err.message}`),
      );
  }
}

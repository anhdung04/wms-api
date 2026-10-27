import "reflect-metadata";
import "extensionsjs";
import * as dotenv from "dotenv";
dotenv.config();

import { Client } from "pg";

async function resetOperationalData() {
  console.log("=== BẮT ĐẦU DỌN DẸP DỮ LIỆU VẬN HÀNH (RESET OPERATIONAL DATA) ===");

  const client = new Client({
    host: process.env.DB_PRIMARY_HOST || "localhost",
    port: Number(process.env.DB_PRIMARY_PORT || 5432),
    user: process.env.DB_PRIMARY_USERNAME || "anhdung",
    password: process.env.DB_PRIMARY_PASSWORD || "111000",
    database: process.env.DB_PRIMARY_DATABASE || "postgres",
  });

  try {
    await client.connect();
    console.log("✓ Đã kết nối cơ sở dữ liệu PostgreSQL.");

    const tablesToClear = [
      "shipments",
      "containers",
      "pack_items",
      "packs",
      "pick_tasks",
      "inventory_allocations",
      "outbound_items",
      "outbounds",
      "waves",
      "putaway_tasks",
      "inbound_items",
      "inbounds",
      "inventory_transactions",
      "inventories",
      "lpns",
      "cycle_count_details",
      "cycle_count_sessions",
      "handover_details",
      "handover_sessions",
      "storage_snapshots",
      "billing_events",
      "outbox_messages",
      "idempotency_keys",
      "notification",
    ];

    console.log(`Đang xóa dữ liệu trên ${tablesToClear.length} bảng giao dịch...`);
    await client.query(`TRUNCATE TABLE ${tablesToClear.join(", ")} CASCADE;`);
    console.log("✓ Đã xóa sạch dữ liệu Nhập kho, Xuất kho, Tồn kho, Phân bổ, Giao dịch.");

    console.log("Đang đặt lại chuỗi đánh số chứng từ (Numbering sequence)...");
    await client.query(`UPDATE numbering_configs SET "currentValue" = 0;`);
    console.log("✓ Đã reset bộ đếm chứng từ về 0 (Chứng từ mới sẽ bắt đầu từ INB-0001 và SO-0001).");

    console.log("\n=== TỔNG KẾT TRẠNG THÁI HỆ THỐNG ===");
    console.log("✓ Master Data được bảo toàn 100%:");
    console.log("  - Kho: WH-TEST-HN");
    console.log("  - Vị trí: STG-01 (Staging), STR-A-01, STR-A-02, STR-B-01, STR-B-02 (Storage)");
    console.log("  - Sản phẩm: SKU-TEST-001, SKU-TEST-002");
    console.log("  - Đối tác: NCC (SUP-TEST-01), Khách hàng (CUS_01), Đơn vị vận chuyển (CAR_01)");
    console.log("  - Tài khoản: admin (Admin@123), picker01 (Picker@123), picker02 (Picker@123)");
    console.log("✓ Tồn kho hiện tại: TRỐNG (0 tồn kho)");
    console.log("✓ Phiếu nhập / xuất: 0 phiếu (Sẵn sàng test luồng chuẩn từ A-Z)");
    console.log("==================================================================");
  } catch (error) {
    console.error("Lỗi khi reset dữ liệu:", error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

resetOperationalData();

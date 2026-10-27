import "reflect-metadata";
import "extensionsjs";
import * as dotenv from "dotenv";
dotenv.config();

import { NestFactory } from "@nestjs/core";
import { setupTransactionContext } from "ape-nestjs-typeorm3-kit";
import { AppModule } from "~/app.module";
import securityHelper from "~/@core/helpers/security.helper";
import { NSLocation, NSMember } from "~/common/enums";
import {
  InventoryEntity,
  LocationEntity,
  MemberEntity,
  ProductEntity,
  RoleEntity,
  WarehouseEntity,
  WarehouseMemberEntity,
} from "~/domains/primary";
import { PRIMARY_CONNECTION_NAME } from "~/databases/constants";
import { DataSource } from "typeorm";
import { getDataSourceByName } from "typeorm-transactional";

const DEFAULT_TENANT_ID = "11111111-1111-4111-8111-111111111111";

async function seedAdvancedOutbound() {
  setupTransactionContext();
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ["error", "warn", "log"],
  });

  try {
    const dataSource =
      getDataSourceByName(PRIMARY_CONNECTION_NAME) || app.get(DataSource);

    const warehouseRepo = dataSource.getRepository(WarehouseEntity);
    const locationRepo = dataSource.getRepository(LocationEntity);
    const productRepo = dataSource.getRepository(ProductEntity);
    const inventoryRepo = dataSource.getRepository(InventoryEntity);
    const memberRepo = dataSource.getRepository(MemberEntity);
    const roleRepo = dataSource.getRepository(RoleEntity);
    const whMemberRepo = dataSource.getRepository(WarehouseMemberEntity);

    const tenantId = process.env.SEED_TENANT_ID || DEFAULT_TENANT_ID;

    // 1. Get Warehouse
    const warehouse = await warehouseRepo.findOne({
      where: { code: "WH-TEST-HN", tenantId },
    });
    if (!warehouse) {
      throw new Error("Warehouse WH-TEST-HN not found! Please run basic seeds first.");
    }
    console.log(`Warehouse: ${warehouse.code} (${warehouse.id})`);

    // 2. Ensure existing level for locations
    const existingLoc = await locationRepo.findOne({
      where: { code: "STR-A-01", warehouseId: warehouse.id, tenantId },
    });
    const defaultLevelId = existingLoc?.levelId;
    if (!defaultLevelId) {
      throw new Error("No default levelId found from STR-A-01");
    }

    // 3. Ensure Locations: STR-A-01, STR-A-02, STR-B-01, STR-B-02
    const locationConfigs = [
      { code: "STR-A-01", name: "Kệ A - Vị trí 01", locationType: NSLocation.ELocationType.STORAGE },
      { code: "STR-A-02", name: "Kệ A - Vị trí 02", locationType: NSLocation.ELocationType.STORAGE },
      { code: "STR-B-01", name: "Kệ B - Vị trí 01", locationType: NSLocation.ELocationType.STORAGE },
      { code: "STR-B-02", name: "Kệ B - Vị trí 02", locationType: NSLocation.ELocationType.STORAGE },
    ];

    const locationsMap = new Map<string, LocationEntity>();

    for (const cfg of locationConfigs) {
      let loc = await locationRepo.findOne({
        where: { code: cfg.code, warehouseId: warehouse.id, tenantId },
      });
      if (!loc) {
        loc = await locationRepo.save(
          locationRepo.create({
            tenantId,
            warehouseId: warehouse.id,
            levelId: defaultLevelId,
            code: cfg.code,
            name: cfg.name,
            locationType: cfg.locationType,
            status: NSLocation.EStatus.ACTIVE,
          }),
        );
        console.log(`Created location: ${loc.code}`);
      } else {
        loc.status = NSLocation.EStatus.ACTIVE;
        loc.name = cfg.name;
        loc = await locationRepo.save(loc);
        console.log(`Existing location: ${loc.code}`);
      }
      locationsMap.set(cfg.code, loc);
    }

    // 4. Products
    const prodA = await productRepo.findOne({ where: { sku: "SKU-TEST-001", tenantId } });
    const prodB = await productRepo.findOne({ where: { sku: "SKU-TEST-002", tenantId } });
    if (!prodA || !prodB) {
      throw new Error("SKU-TEST-001 or SKU-TEST-002 not found");
    }

    // 5. Seed Inventories with Batches & Expiry Dates for FIFO/FEFO
    const inventoryConfigs = [
      {
        locationCode: "STR-A-01",
        product: prodA,
        quantity: 50,
        batchNumber: "LOT-EXP-2026-EARLY",
        expiryDate: "2026-11-20", // Near expiry! FEFO priority!
      },
      {
        locationCode: "STR-A-02",
        product: prodA,
        quantity: 80,
        batchNumber: "LOT-EXP-2027-LATE",
        expiryDate: "2027-12-31", // Far expiry
      },
      {
        locationCode: "STR-B-01",
        product: prodB,
        quantity: 60,
        batchNumber: "LOT-B01-2027",
        expiryDate: "2027-06-30",
      },
      {
        locationCode: "STR-B-02",
        product: prodB,
        quantity: 70,
        batchNumber: "LOT-B02-2027",
        expiryDate: "2027-10-15",
      },
    ];

    for (const invCfg of inventoryConfigs) {
      const loc = locationsMap.get(invCfg.locationCode)!;
      let inv = await inventoryRepo.findOne({
        where: {
          tenantId,
          warehouseId: warehouse.id,
          locationId: loc.id,
          productId: invCfg.product.id,
          batchNumber: invCfg.batchNumber,
        },
      });

      if (!inv) {
        inv = await inventoryRepo.save(
          inventoryRepo.create({
            tenantId,
            warehouseId: warehouse.id,
            locationId: loc.id,
            productId: invCfg.product.id,
            quantity: invCfg.quantity,
            batchNumber: invCfg.batchNumber,
            expiryDate: invCfg.expiryDate,
            inventoryStatus: "GOOD" as any,
          }),
        );
        console.log(`Created inventory for ${invCfg.product.sku} at ${loc.code} with batch ${invCfg.batchNumber} (qty: ${invCfg.quantity})`);
      } else {
        inv.quantity = invCfg.quantity;
        inv.expiryDate = invCfg.expiryDate;
        inv = await inventoryRepo.save(inv);
        console.log(`Updated inventory for ${invCfg.product.sku} at ${loc.code} (qty: ${invCfg.quantity})`);
      }
    }

    // 6. Seed Picker Members
    const role = await roleRepo.findOne({ where: { tenantId, name: "Admin" } });
    if (!role) {
      throw new Error("Admin role not found");
    }

    const pickerConfigs = [
      { username: "picker01", fullName: "Nguyễn Văn Nhặt (Picker 01)", pass: "Picker@123" },
      { username: "picker02", fullName: "Trần Thị Nhặt (Picker 02)", pass: "Picker@123" },
    ];

    for (const pCfg of pickerConfigs) {
      let member = await memberRepo.findOne({
        where: { tenantId, username: pCfg.username },
      });
      if (!member) {
        member = await memberRepo.save(
          memberRepo.create({
            tenantId,
            username: pCfg.username,
            password: await securityHelper.hash(pCfg.pass),
            fullName: pCfg.fullName,
            type: NSMember.EType.TENANT_USER,
            status: NSMember.EStatus.ACTIVE,
            roles: [role],
          }),
        );
        console.log(`Created member: ${member.username} (${member.id})`);
      } else {
        member.status = NSMember.EStatus.ACTIVE;
        member.fullName = pCfg.fullName;
        member = await memberRepo.save(member);
        console.log(`Existing member: ${member.username}`);
      }

      // Link to warehouse_member
      const whMember = await whMemberRepo.findOne({
        where: { tenantId, warehouseId: warehouse.id, memberId: member.id },
      });
      if (!whMember) {
        await whMemberRepo.save(
          whMemberRepo.create({
            tenantId,
            warehouseId: warehouse.id,
            memberId: member.id,
          }),
        );
        console.log(`Linked ${member.username} to warehouse ${warehouse.code}`);
      }
    }

    console.log("\n=======================================================");
    console.log("ADVANCED SEED COMPLETED SUCCESSFULLY!");
    console.log("Locations available: STR-A-01, STR-A-02, STR-B-01, STR-B-02");
    console.log("SKU-TEST-001 at STR-A-01: 50 pcs (Exp: 2026-11-20 - Early / Near Expiry)");
    console.log("SKU-TEST-001 at STR-A-02: 80 pcs (Exp: 2027-12-31 - Late Expiry)");
    console.log("SKU-TEST-002 at STR-B-01: 60 pcs (Exp: 2027-06-30)");
    console.log("SKU-TEST-002 at STR-B-02: 70 pcs (Exp: 2027-10-15)");
    console.log("Picker 01: picker01 / Picker@123");
    console.log("Picker 02: picker02 / Picker@123");
    console.log("=======================================================\n");
  } catch (error) {
    console.error("Seed failed:", error);
    process.exit(1);
  } finally {
    await app.close();
  }
}

void seedAdvancedOutbound();

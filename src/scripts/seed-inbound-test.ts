import "reflect-metadata";
import "extensionsjs";
import * as dotenv from "dotenv";
dotenv.config();

import { NestFactory } from "@nestjs/core";
import { setupTransactionContext } from "ape-nestjs-typeorm3-kit";
import { Repository } from "typeorm";
import { getDataSourceByName } from "typeorm-transactional";
import { AppModule } from "~/app.module";
import {
  NSCatalog,
  NSInbound,
  NSLocation,
  NSNumbering,
  NSWarehouse,
} from "~/common/enums";
import { PRIMARY_CONNECTION_NAME } from "~/databases/constants";
import {
  AisleEntity,
  InboundEntity,
  InboundItemEntity,
  LevelEntity,
  LocationEntity,
  NumberingConfigEntity,
  ProductEntity,
  RackEntity,
  SupplierEntity,
  UomEntity,
  WarehouseEntity,
  ZoneEntity,
} from "~/domains/primary";
import { DataSource } from "typeorm";

const DEFAULT_TENANT_ID = "11111111-1111-4111-8111-111111111111";
const SEED_ACTOR = "seed:inbound-test";

type LocationSeed = {
  code: string;
  name: string;
  locationType: NSLocation.ELocationType;
  zoneCode: string;
  zoneName: string;
  aisleCode: string;
  aisleName: string;
  rackCode: string;
  rackName: string;
  levelCode: string;
  levelName: string;
};

const LOCATIONS: LocationSeed[] = [
  {
    code: "STG-01",
    name: "Vị trí staging",
    locationType: NSLocation.ELocationType.STAGING,
    zoneCode: "Z-STG",
    zoneName: "Khu staging",
    aisleCode: "A-STG-01",
    aisleName: "Lối staging 1",
    rackCode: "R-STG-01",
    rackName: "Kệ staging 1",
    levelCode: "L-STG-01",
    levelName: "Tầng staging 1",
  },
  {
    code: "STR-A-01",
    name: "Kệ A - 01",
    locationType: NSLocation.ELocationType.STORAGE,
    zoneCode: "Z-STR",
    zoneName: "Khu storage",
    aisleCode: "A-STR-01",
    aisleName: "Lối kệ A",
    rackCode: "R-STR-01",
    rackName: "Kệ A",
    levelCode: "L-STR-01",
    levelName: "Tầng 1",
  },
];

const PRODUCTS = [
  {
    sku: "SKU-TEST-001",
    name: "SP test inbound A",
    lotManagement: true,
    expiryManagement: true,
  },
  {
    sku: "SKU-TEST-002",
    name: "SP test inbound B",
    lotManagement: true,
    expiryManagement: true,
  },
] as const;

async function upsertUom(
  repo: Repository<UomEntity>,
  tenantId: string,
  abbreviation: string,
  name: string,
): Promise<UomEntity> {
  let row = await repo.findOne({ where: { tenantId, abbreviation } });
  if (!row) {
    row = await repo.save(
      repo.create({
        tenantId,
        abbreviation,
        name,
        status: NSCatalog.EStatus.ACTIVE,
        createdBy: SEED_ACTOR,
      }),
    );
    console.log(`Created UOM ${abbreviation}: ${row.id}`);
    return row;
  }
  row.name = name;
  row.status = NSCatalog.EStatus.ACTIVE;
  row.updatedBy = SEED_ACTOR;
  return repo.save(row);
}

async function upsertSupplier(
  repo: Repository<SupplierEntity>,
  tenantId: string,
  code: string,
  name: string,
  contactInfo: string,
): Promise<SupplierEntity> {
  let row = await repo.findOne({ where: { tenantId, code } });
  if (!row) {
    row = await repo.save(
      repo.create({
        tenantId,
        code,
        name,
        contactInfo,
        status: NSCatalog.EStatus.ACTIVE,
        createdBy: SEED_ACTOR,
      }),
    );
    console.log(`Created supplier ${code}: ${row.id}`);
    return row;
  }
  row.name = name;
  row.contactInfo = contactInfo;
  row.status = NSCatalog.EStatus.ACTIVE;
  row.updatedBy = SEED_ACTOR;
  return repo.save(row);
}

async function upsertWarehouse(
  repo: Repository<WarehouseEntity>,
  tenantId: string,
  code: string,
  name: string,
  locationAddress: string,
): Promise<WarehouseEntity> {
  let row = await repo.findOne({ where: { tenantId, code } });
  if (!row) {
    row = await repo.save(
      repo.create({
        tenantId,
        code,
        name,
        locationAddress,
        status: NSWarehouse.EStatus.ACTIVE,
        createdBy: SEED_ACTOR,
      }),
    );
    console.log(`Created warehouse ${code}: ${row.id}`);
    return row;
  }
  row.name = name;
  row.locationAddress = locationAddress;
  row.status = NSWarehouse.EStatus.ACTIVE;
  row.updatedBy = SEED_ACTOR;
  return repo.save(row);
}

async function upsertLocationTree(
  dataSource: DataSource,
  tenantId: string,
  warehouseId: string,
  spec: LocationSeed,
): Promise<LocationEntity> {
  const zoneRepo = dataSource.getRepository(ZoneEntity);
  const aisleRepo = dataSource.getRepository(AisleEntity);
  const rackRepo = dataSource.getRepository(RackEntity);
  const levelRepo = dataSource.getRepository(LevelEntity);
  const locationRepo = dataSource.getRepository(LocationEntity);

  let zone = await zoneRepo.findOne({
    where: { tenantId, warehouseId, code: spec.zoneCode },
  });
  if (!zone) {
    zone = await zoneRepo.save(
      zoneRepo.create({
        tenantId,
        warehouseId,
        code: spec.zoneCode,
        name: spec.zoneName,
        status: NSWarehouse.EStatus.ACTIVE,
        createdBy: SEED_ACTOR,
      }),
    );
  }

  let aisle = await aisleRepo.findOne({
    where: { tenantId, zoneId: zone.id, code: spec.aisleCode },
  });
  if (!aisle) {
    aisle = await aisleRepo.save(
      aisleRepo.create({
        tenantId,
        zoneId: zone.id!,
        code: spec.aisleCode,
        name: spec.aisleName,
        status: NSWarehouse.EStatus.ACTIVE,
        createdBy: SEED_ACTOR,
      }),
    );
  }

  let rack = await rackRepo.findOne({
    where: { tenantId, aisleId: aisle.id, code: spec.rackCode },
  });
  if (!rack) {
    rack = await rackRepo.save(
      rackRepo.create({
        tenantId,
        aisleId: aisle.id!,
        code: spec.rackCode,
        name: spec.rackName,
        status: NSWarehouse.EStatus.ACTIVE,
        createdBy: SEED_ACTOR,
      }),
    );
  }

  let level = await levelRepo.findOne({
    where: { tenantId, rackId: rack.id, code: spec.levelCode },
  });
  if (!level) {
    level = await levelRepo.save(
      levelRepo.create({
        tenantId,
        rackId: rack.id!,
        code: spec.levelCode,
        name: spec.levelName,
        status: NSWarehouse.EStatus.ACTIVE,
        createdBy: SEED_ACTOR,
      }),
    );
  }

  let location = await locationRepo.findOne({
    where: { tenantId, warehouseId, code: spec.code },
  });
  if (!location) {
    location = await locationRepo.save(
      locationRepo.create({
        tenantId,
        warehouseId,
        levelId: level.id!,
        code: spec.code,
        name: spec.name,
        locationType: spec.locationType,
        status: NSLocation.EStatus.ACTIVE,
        createdBy: SEED_ACTOR,
      }),
    );
    console.log(`Created location ${spec.code} (${spec.locationType}): ${location.id}`);
    return location;
  }

  location.levelId = level.id!;
  location.name = spec.name;
  location.locationType = spec.locationType;
  location.status = NSLocation.EStatus.ACTIVE;
  location.updatedBy = SEED_ACTOR;
  return locationRepo.save(location);
}

async function upsertProduct(
  repo: Repository<ProductEntity>,
  tenantId: string,
  baseUomId: string,
  spec: (typeof PRODUCTS)[number],
): Promise<ProductEntity> {
  let row = await repo.findOne({ where: { tenantId, sku: spec.sku } });
  if (!row) {
    row = await repo.save(
      repo.create({
        tenantId,
        sku: spec.sku,
        name: spec.name,
        baseUomId,
        lotManagement: spec.lotManagement,
        expiryManagement: spec.expiryManagement,
        serialTracking: false,
        status: NSCatalog.EStatus.ACTIVE,
        createdBy: SEED_ACTOR,
      }),
    );
    console.log(`Created product ${spec.sku}: ${row.id}`);
    return row;
  }
  row.name = spec.name;
  row.baseUomId = baseUomId;
  row.lotManagement = spec.lotManagement;
  row.expiryManagement = spec.expiryManagement;
  row.status = NSCatalog.EStatus.ACTIVE;
  row.updatedBy = SEED_ACTOR;
  return repo.save(row);
}

async function upsertNumberingConfig(
  repo: Repository<NumberingConfigEntity>,
  tenantId: string,
): Promise<NumberingConfigEntity> {
  let outboundRow = await repo.findOne({
    where: { tenantId, entityType: NSNumbering.EEntityType.OUTBOUND },
  });
  if (!outboundRow) {
    outboundRow = await repo.save(
      repo.create({
        tenantId,
        entityType: NSNumbering.EEntityType.OUTBOUND,
        name: "Outbound Order (seed)",
        prefix: "SO-",
        padLength: 4,
        currentValue: 0,
        isActive: true,
        createdBy: SEED_ACTOR,
      }),
    );
    console.log(`Created OUTBOUND numbering config: ${outboundRow.id}`);
  }

  let cycleCountRow = await repo.findOne({
    where: { tenantId, entityType: NSNumbering.EEntityType.CYCLE_COUNT },
  });
  if (!cycleCountRow) {
    cycleCountRow = await repo.save(
      repo.create({
        tenantId,
        entityType: NSNumbering.EEntityType.CYCLE_COUNT,
        name: "Cycle Count (seed)",
        prefix: "CC-",
        padLength: 4,
        currentValue: 0,
        isActive: true,
        createdBy: SEED_ACTOR,
      }),
    );
    console.log(`Created CYCLE_COUNT numbering config: ${cycleCountRow.id}`);
  }

  let row = await repo.findOne({
    where: { tenantId, entityType: NSNumbering.EEntityType.INBOUND },
  });
  if (!row) {
    row = await repo.save(
      repo.create({
        tenantId,
        entityType: NSNumbering.EEntityType.INBOUND,
        name: "Inbound ASN (seed)",
        prefix: "INB-",
        padLength: 4,
        currentValue: 0,
        isActive: true,
        createdBy: SEED_ACTOR,
      }),
    );
    console.log(`Created INBOUND numbering config: ${row.id}`);
    return row;
  }
  row.isActive = true;
  row.updatedBy = SEED_ACTOR;
  return repo.save(row);
}

async function upsertPlannedInbound(params: {
  inboundRepo: Repository<InboundEntity>;
  inboundItemRepo: Repository<InboundItemEntity>;
  tenantId: string;
  referenceNumber: string;
  warehouseId: string;
  supplierId: string;
  productId: string;
  uomId: string;
}): Promise<InboundEntity> {
  const {
    inboundRepo,
    inboundItemRepo,
    tenantId,
    referenceNumber,
    warehouseId,
    supplierId,
    productId,
    uomId,
  } = params;

  let inbound = await inboundRepo.findOne({
    where: { tenantId, referenceNumber },
    relations: { items: true },
  });
  if (inbound) {
    console.log(`Inbound ${referenceNumber} already exists: ${inbound.id}`);
    return inbound;
  }

  inbound = await inboundRepo.save(
    inboundRepo.create({
      tenantId,
      referenceNumber,
      warehouseId,
      supplierId,
      status: NSInbound.EInboundStatus.PLANNED,
      plannedArrivalDate: "2026-08-25",
      note: "Seed — happy path test (receive → QC PASS → putaway → complete)",
      createdBy: SEED_ACTOR,
    }),
  );

  await inboundItemRepo.save(
    inboundItemRepo.create({
      tenantId,
      inboundId: inbound.id!,
      productId,
      uomId,
      plannedQuantity: 10,
      receivedQuantity: 0,
      batchNumber: "LOT-TEST-001",
      expiryDate: "2026-12-31",
      createdBy: SEED_ACTOR,
    }),
  );

  console.log(`Created inbound ${referenceNumber}: ${inbound.id}`);
  return inbound;
}

async function seed() {
  setupTransactionContext();
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ["error", "warn", "log"],
  });

  try {
    const dataSource =
      getDataSourceByName(PRIMARY_CONNECTION_NAME) || app.get(DataSource);
    const tenantId = process.env.SEED_TENANT_ID || DEFAULT_TENANT_ID;

    const uomRepo = dataSource.getRepository(UomEntity);
    const supplierRepo = dataSource.getRepository(SupplierEntity);
    const warehouseRepo = dataSource.getRepository(WarehouseEntity);
    const productRepo = dataSource.getRepository(ProductEntity);
    const numberingRepo = dataSource.getRepository(NumberingConfigEntity);
    const inboundRepo = dataSource.getRepository(InboundEntity);
    const inboundItemRepo = dataSource.getRepository(InboundItemEntity);

    const pcs = await upsertUom(uomRepo, tenantId, "PCS", "Cái");
    await upsertUom(uomRepo, tenantId, "BOX", "Thùng");

    const supplier = await upsertSupplier(
      supplierRepo,
      tenantId,
      "SUP-TEST-01",
      "NCC Test Inbound",
      "0901234567",
    );

    const warehouse = await upsertWarehouse(
      warehouseRepo,
      tenantId,
      "WH-TEST-HN",
      "Kho test Inbound HN",
      "Hà Nội",
    );

    const locations: LocationEntity[] = [];
    for (const spec of LOCATIONS) {
      locations.push(
        await upsertLocationTree(dataSource, tenantId, warehouse.id!, spec),
      );
    }

    const products: ProductEntity[] = [];
    for (const spec of PRODUCTS) {
      products.push(await upsertProduct(productRepo, tenantId, pcs.id!, spec));
    }

    await upsertNumberingConfig(numberingRepo, tenantId);

    const inbound = await upsertPlannedInbound({
      inboundRepo,
      inboundItemRepo,
      tenantId,
      referenceNumber: "ASN-TEST-001",
      warehouseId: warehouse.id!,
      supplierId: supplier.id!,
      productId: products[0].id!,
      uomId: pcs.id!,
    });

    const staging = locations.find((l) => l.code === "STG-01");
    const storage = locations.find((l) => l.code === "STR-A-01");

    console.log("\n——— Inbound test seed complete ———");
    console.log(`tenantId:     ${tenantId}`);
    console.log(`warehouse:    WH-TEST-HN → ${warehouse.id}`);
    console.log(`supplier:     SUP-TEST-01 → ${supplier.id}`);
    console.log(`uom PCS:      ${pcs.id}`);
    console.log(`product A:    SKU-TEST-001 → ${products[0].id}`);
    console.log(`product B:    SKU-TEST-002 → ${products[1].id}`);
    console.log(`staging:      STG-01 → ${staging?.id}`);
    console.log(`storage:      STR-A-01 → ${storage?.id}`);
    console.log(`inbound:      ASN-TEST-001 → ${inbound.id} (${inbound.status})`);
    console.log("\nLogin: admin / Admin@123  (run npm run seed:admin if needed)");
    console.log("UI: /inbound → mở ASN-TEST-001 → Start receiving");
    console.log("Receive tip: dùng lpnNumber = LPN-TEST-001 để tra DB sau receive");
    console.log("\nCSV mẫu (ASN-TEST-002 — tạo thủ công + import):");
    console.log("sku,quantity,uom,batchNumber,expiryDate");
    console.log("SKU-TEST-001,6,PCS,LOT-A,2026-12-31");
    console.log("SKU-TEST-002,4,PCS,LOT-B,2027-06-30");
  } finally {
    await app.close();
  }
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});

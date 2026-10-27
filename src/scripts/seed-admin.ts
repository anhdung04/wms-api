import "reflect-metadata";
import "extensionsjs";
import * as dotenv from "dotenv";
dotenv.config();

import { NestFactory } from "@nestjs/core";
import { setupTransactionContext } from "ape-nestjs-typeorm3-kit";
import { AppModule } from "~/app.module";
import securityHelper from "~/@core/helpers/security.helper";
import { NSMember, NSNumbering, NSRole, allPermissionCodes } from "~/common/enums";
import { MemberEntity, NumberingConfigEntity, RoleEntity } from "~/domains/primary";
import { PRIMARY_CONNECTION_NAME } from "~/databases/constants";
import { DataSource } from "typeorm";
import { getDataSourceByName } from "typeorm-transactional";

const DEFAULT_TENANT_ID = "11111111-1111-4111-8111-111111111111";

async function seed() {
  setupTransactionContext();
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ["error", "warn", "log"],
  });

  try {
    const dataSource =
      getDataSourceByName(PRIMARY_CONNECTION_NAME) || app.get(DataSource);

    const memberRepo = dataSource.getRepository(MemberEntity);
    const roleRepo = dataSource.getRepository(RoleEntity);

    const tenantId = process.env.SEED_TENANT_ID || DEFAULT_TENANT_ID;
    const username = process.env.SEED_ADMIN_USER || "admin";
    const password = process.env.SEED_ADMIN_PASS || "Admin@123";

    let role = await roleRepo.findOne({
      where: { tenantId, name: "Admin" },
    });
    if (!role) {
      role = roleRepo.create({
        tenantId,
        name: "Admin",
        description: "Full access (seed)",
        status: NSRole.EStatus.ACTIVE,
        permissionCodes: allPermissionCodes(),
      });
      role = await roleRepo.save(role);
      console.log(`Created Admin role: ${role.id}`);
    } else {
      role.permissionCodes = allPermissionCodes();
      role = await roleRepo.save(role);
      console.log(`Updated Admin role permissions: ${role.id}`);
    }

    let member = await memberRepo.findOne({
      where: { tenantId, username },
      relations: { roles: true },
    });

    if (!member) {
      member = memberRepo.create({
        tenantId,
        username,
        password: await securityHelper.hash(password),
        fullName: "System Admin",
        type: NSMember.EType.TENANT_MASTER,
        status: NSMember.EStatus.ACTIVE,
        roles: [role],
      });
      member = await memberRepo.save(member);
      console.log(`Created admin member: ${member.id}`);
    } else {
      member.type = NSMember.EType.TENANT_MASTER;
      member.status = NSMember.EStatus.ACTIVE;
      member.roles = [role];
      if (process.env.SEED_ADMIN_PASS) {
        member.password = await securityHelper.hash(password);
      }
      member = await memberRepo.save(member);
      console.log(`Updated admin member: ${member.id}`);
    }

    const numberingRepo = dataSource.getRepository(NumberingConfigEntity);
    const defaultConfigs = [
      {
        entityType: NSNumbering.EEntityType.INBOUND,
        name: "Inbound ASN (seed)",
        prefix: "INB-",
      },
      {
        entityType: NSNumbering.EEntityType.OUTBOUND,
        name: "Outbound Order (seed)",
        prefix: "SO-",
      },
      {
        entityType: NSNumbering.EEntityType.CYCLE_COUNT,
        name: "Cycle Count (seed)",
        prefix: "CC-",
      },
    ];

    for (const cfg of defaultConfigs) {
      let existing = await numberingRepo.findOne({
        where: { tenantId, entityType: cfg.entityType },
      });
      if (!existing) {
        existing = numberingRepo.create({
          tenantId,
          entityType: cfg.entityType,
          name: cfg.name,
          prefix: cfg.prefix,
          padLength: 4,
          currentValue: 0,
          isActive: true,
          createdBy: "seed",
        });
        await numberingRepo.save(existing);
        console.log(`Created ${cfg.entityType} numbering config: ${existing.id}`);
      }
    }

    console.log("——— Seed complete ———");
    console.log(`tenantId:  ${tenantId}`);
    console.log(`username:  ${username}`);
    console.log(`password:  ${password}`);
    console.log("Login: POST /api/client/auth/login");
  } finally {
    await app.close();
  }
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});

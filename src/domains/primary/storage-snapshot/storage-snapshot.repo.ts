import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { StorageSnapshotEntity } from "./storage-snapshot.entity";

@DefEntityRepository(StorageSnapshotEntity)
export class StorageSnapshotRepo extends PrimaryRepo<StorageSnapshotEntity> {}

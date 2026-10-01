import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { WebhookDeliveryEntity } from "./webhook-delivery.entity";

@DefEntityRepository(WebhookDeliveryEntity)
export class WebhookDeliveryRepo extends PrimaryRepo<WebhookDeliveryEntity> {}

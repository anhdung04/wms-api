import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { WebhookEndpointEntity } from "./webhook-endpoint.entity";

@DefEntityRepository(WebhookEndpointEntity)
export class WebhookEndpointRepo extends PrimaryRepo<WebhookEndpointEntity> {}

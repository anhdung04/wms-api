import { Injectable } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'

export const GUARD_CODE = 'CLIENT_AUTH_JWT'

@Injectable()
export class ClientAuthGuard extends AuthGuard(GUARD_CODE) {}

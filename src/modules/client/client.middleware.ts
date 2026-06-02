import { Injectable, NestMiddleware, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Request, Response } from 'express'
import { configEnv } from '~/@config/env'
import { RequestContext } from '~/@core/context'
import { KEY_HEADER, KEY_SESSION_CONTEXT } from '~/common/constants'
import { ClientSessionDto } from './member-auth/dto'
import { MemberAuthService } from './member-auth/member-auth.service'

@Injectable()
export class ClientMiddleware implements NestMiddleware {
  constructor(
    private jwtService: JwtService,
    private memberAuthService: MemberAuthService,
  ) {}

  async use(req: Request, res: Response, next: Function) {
    const { JWT_SECRET } = configEnv()
    const { headers = {} } = req
    if (!headers || !headers[KEY_HEADER.AUTHORIZATION]) {
      return next(new UnauthorizedException('Unauthorized'))
    }

    const accessTokenBearer = headers[KEY_HEADER.AUTHORIZATION] as string
    const accessToken = accessTokenBearer.replace('Bearer', '').trim()
    if (!accessToken) {
      return next(new UnauthorizedException('Unauthorized'))
    }

    // 1) Verify JWT locally (signature/expiry). This should not depend on DB.
    let payload: any
    try {
      payload = await this.jwtService.verifyAsync(accessToken, { secret: JWT_SECRET })
    } catch (error) {
      return next(new UnauthorizedException('Unauthorized'))
    }

    const memberId = payload?.sub
    if (!memberId) {
      return next(new UnauthorizedException('Unauthorized'))
    }

    // 2) Fetch member session info (DB/cache). Connectivity issues should not be surfaced as 401.
    let member: any
    try {
      member = await this.memberAuthService.getMemberSessionInfo(memberId)
    } catch (error) {
      const errMsg = String((error as any)?.message || '')
      const errCode = String((error as any)?.code || '')
      const looksLikeConnectivity =
        errCode === 'ETIMEDOUT' ||
        errCode === 'ECONNREFUSED' ||
        errCode === 'EHOSTUNREACH' ||
        errMsg.includes('ETIMEDOUT') ||
        errMsg.includes('ECONNREFUSED') ||
        errMsg.includes('EHOSTUNREACH')

      if (looksLikeConnectivity) {
        return next(new ServiceUnavailableException('Auth dependency unavailable'))
      }
      return next(new UnauthorizedException('Unauthorized'))
    }

    if (!member) {
      return next(new UnauthorizedException('Unauthorized'))
    }

    RequestContext.setAttribute<ClientSessionDto>(KEY_SESSION_CONTEXT.CLIENT_SESSION, {
      accessToken,
      refreshToken: '',
      member: member,
    })

    if (member?.tenantId) {
      RequestContext.setAttribute<string>(KEY_SESSION_CONTEXT.TENANT, member.tenantId)
    }

    return next()
  }
}

import { Injectable } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { configEnv } from '~/@config/env'
import { GUARD_CODE } from './client-auth.guard'
import { InjectRepo } from 'ape-nestjs-typeorm3-kit'
import { MemberRepo } from '~/domains/primary'

@Injectable()
export class ClientAuthStrategy extends PassportStrategy(Strategy, GUARD_CODE) {
  constructor(@InjectRepo(MemberRepo) private memberRepo: MemberRepo) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configEnv().JWT_SECRET,
    })
  }

  async validate(payload: any) {
    // console.log(`=====CLIENT AUTH STRATEGY=====`, payload)
    // 'sub' là claim tiêu chuẩn trong JWT cho ID người dùng.
    // Dựa vào payload của token, chúng ta tìm lại member trong DB để đảm bảo
    // dữ liệu (đặc biệt là roles và permissions) luôn được cập nhật.
    const member = await this.memberRepo.findOne({
      where: { id: payload.sub },
      relations: ['roles'],
    })

    // Passport.js sẽ tự động ném ra UnauthorizedException nếu member là null.
    return member
  }
}

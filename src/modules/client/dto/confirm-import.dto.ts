import { ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsBoolean, IsEnum, IsOptional } from "class-validator";

export enum ConflictStrategy {
  SKIP = "SKIP",
  OVERWRITE = "OVERWRITE",
}

export class ConfirmImportDto {
  @ApiPropertyOptional({
    enum: ConflictStrategy,
    default: ConflictStrategy.SKIP,
    description: "SKIP: bỏ qua bản ghi đã tồn tại | OVERWRITE: ghi đè thông tin",
  })
  @IsEnum(ConflictStrategy)
  @IsOptional()
  conflictStrategy: ConflictStrategy = ConflictStrategy.SKIP;

  @ApiPropertyOptional({
    default: true,
    description: "true: chỉ import các dòng hợp lệ, bỏ qua lỗi | false: hủy import nếu có bất kỳ dòng nào lỗi",
  })
  @Transform(({ value }) => {
    if (value === "true" || value === true) return true;
    if (value === "false" || value === false) return false;
    return value;
  })
  @IsBoolean()
  @IsOptional()
  importValidOnly: boolean = true;
}

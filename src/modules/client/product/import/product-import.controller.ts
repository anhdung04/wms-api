import {
  Body,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import dayjs from "dayjs";
import { Response } from "express";
import { DefController, DefGet, DefPost } from "ape-nestjs-typeorm3-kit";
import { BusinessException } from "~/@systems/exceptions";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../../@guards";
import { ConfirmImportDto } from "../../dto/confirm-import.dto";
import { ProductImportService } from "./product-import.service";

@ApiTags("Product Import")
@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("products/import")
export class ProductImportController {
  constructor(private readonly productImportService: ProductImportService) {}

  @ApiOperation({ summary: "Tải template Excel để import sản phẩm" })
  @DefGet("template")
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT.VIEW])
  async downloadTemplate(@Res() res: Response): Promise<void> {
    const buffer = await this.productImportService.generateTemplate();
    const filename = `product_import_template_${dayjs().format("YYYYMMDD")}.xlsx`;
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  @ApiOperation({
    summary: "Preview kết quả import — validate với DB, không lưu dữ liệu",
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: { file: { type: "string", format: "binary" } },
    },
  })
  @UseInterceptors(FileInterceptor("file"))
  @DefPost("preview")
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT.VIEW])
  async previewImport(@UploadedFile() file: Express.Multer.File) {
    this.validateUploadedFile(file);
    return this.productImportService.previewImport(file.buffer);
  }

  @ApiOperation({ summary: "Xác nhận import — lưu dữ liệu vào DB" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        file: { type: "string", format: "binary" },
        conflictStrategy: {
          type: "string",
          enum: ["SKIP", "OVERWRITE"],
          default: "SKIP",
        },
        importValidOnly: { type: "boolean", default: true },
      },
    },
  })
  @UseInterceptors(FileInterceptor("file"))
  @DefPost("confirm")
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT.CREATE])
  async confirmImport(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ConfirmImportDto,
  ) {
    this.validateUploadedFile(file);
    return this.productImportService.confirmImport(file.buffer, dto);
  }

  // ─── Private ────────────────────────────────────────────

  private validateUploadedFile(file: Express.Multer.File): void {
    if (!file) {
      throw new BusinessException("Vui lòng tải lên file Excel.");
    }
    const allowedMime =
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    const isXlsx =
      file.mimetype === allowedMime ||
      file.originalname?.toLowerCase().endsWith(".xlsx");
    if (!isXlsx) {
      throw new BusinessException("Chỉ chấp nhận file định dạng .xlsx");
    }
    const MAX_SIZE_MB = 5;
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      throw new BusinessException(
        `Kích thước file không được vượt quá ${MAX_SIZE_MB}MB`,
      );
    }
  }
}

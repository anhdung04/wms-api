import {
  BadRequestException,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import { DefController, DefPost } from "ape-nestjs-typeorm3-kit";
import { UploadFileService } from "~/modules/@share/services/upload-file.service";

@ApiTags("Upload Files")
@ApiBearerAuth("bearer")
@DefController("uploadFiles")
export class UploadFileController {
  constructor(private readonly uploadFileService: UploadFileService) {}

  @DefPost("upload_single_s3", {
    summary: "Hàm upload file lên S3 / Storage",
  })
  @UseInterceptors(FileInterceptor("file"))
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        file: {
          type: "string",
          format: "binary",
        },
      },
    },
  })
  @ApiOperation({ summary: "Upload một file lên hệ thống lưu trữ S3/Local" })
  async uploadSingleS3(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException("File is required");
    }

    return this.uploadFileService.uploadFile(
      file.buffer,
      file.originalname || `file-${Date.now()}`,
      file.mimetype,
      "documents",
    );
  }
}

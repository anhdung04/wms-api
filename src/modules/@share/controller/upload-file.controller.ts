import { Controller, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiTags } from "@nestjs/swagger";
import { UploadFileService } from "../services/upload-file.service";
import { DefPost } from "ape-nestjs-typeorm3-kit";
import { nanoid } from "nanoid";

@ApiTags("Upload Files")
@Controller("uploadFiles")
export class UploadFileController {
  constructor(private readonly uploadFileService: UploadFileService) {}

  @DefPost("upload_single_s3", {
    summary: "Hàm upload file lên S3",
  })
  @UseInterceptors(FileInterceptor("file"))
  uploadSingleS3(@UploadedFile() file: Express.Multer.File) {
    return this.uploadFileService.uploadFile(
      file.buffer,
      nanoid(10),
      file.mimetype,
    );
  }
}

import { Test, TestingModule } from "@nestjs/testing";
import { UploadFileController } from "./upload-file.controller";
import { UploadFileService } from "~/modules/@share/services/upload-file.service";
import { BadRequestException } from "@nestjs/common";

describe("UploadFileController", () => {
  let controller: UploadFileController;
  let mockUploadFileService: jest.Mocked<UploadFileService>;

  beforeEach(async () => {
    mockUploadFileService = {
      uploadFile: jest.fn().mockResolvedValue({
        key: "documents/avatar-uuid.png",
        Key: "documents/avatar-uuid.png",
        Location: "http://localhost:4001/public/documents/avatar-uuid.png",
        fileUrl: "http://localhost:4001/public/documents/avatar-uuid.png",
        Bucket: "local-storage",
      }),
      uploadMultipleFiles: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UploadFileController],
      providers: [
        {
          provide: UploadFileService,
          useValue: mockUploadFileService,
        },
      ],
    }).compile();

    controller = module.get<UploadFileController>(UploadFileController);
  });

  it("should be defined", () => {
    expect(controller).toBeDefined();
  });

  it("should upload single file successfully", async () => {
    const mockFile: Express.Multer.File = {
      buffer: Buffer.from("image dummy bytes"),
      originalname: "avatar.png",
      mimetype: "image/png",
      fieldname: "file",
      encoding: "7bit",
      size: 1024,
      destination: "",
      filename: "",
      path: "",
      stream: null as any,
    };

    const res = await controller.uploadSingleS3(mockFile);

    expect(mockUploadFileService.uploadFile).toHaveBeenCalledWith(
      mockFile.buffer,
      "avatar.png",
      "image/png",
      "documents",
    );
    expect(res.key).toBe("documents/avatar-uuid.png");
    expect(res.Location).toBe("http://localhost:4001/public/documents/avatar-uuid.png");
  });

  it("should throw BadRequestException if file is null or undefined", async () => {
    await expect(controller.uploadSingleS3(null as any)).rejects.toThrow(BadRequestException);
  });
});

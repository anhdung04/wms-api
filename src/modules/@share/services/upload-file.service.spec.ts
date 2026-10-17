import { Test, TestingModule } from "@nestjs/testing";
import { UploadFileService } from "./upload-file.service";
import { StorageContract } from "../contracts/storage.contract";

describe("UploadFileService", () => {
  let service: UploadFileService;
  let mockStorageService: jest.Mocked<StorageContract>;

  beforeEach(async () => {
    mockStorageService = {
      upload: jest.fn().mockResolvedValue({
        key: "documents/test-abc-123.png",
        fileUrl: "http://localhost:4001/public/documents/test-abc-123.png",
      }),
      uploadStream: jest.fn(),
      getSignedUrl: jest.fn(),
      download: jest.fn(),
      listFiles: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadFileService,
        {
          provide: StorageContract,
          useValue: mockStorageService,
        },
      ],
    }).compile();

    service = module.get<UploadFileService>(UploadFileService);
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  it("should upload a buffer and return formatted S3 response", async () => {
    const buffer = Buffer.from("test image content");
    const result = await service.uploadFile(buffer, "photo.png", "image/png", "documents");

    expect(mockStorageService.upload).toHaveBeenCalledWith(
      buffer,
      "photo.png",
      "documents",
    );
    expect(result).toMatchObject({
      key: "documents/test-abc-123.png",
      Key: "documents/test-abc-123.png",
      Location: "http://localhost:4001/public/documents/test-abc-123.png",
      fileUrl: "http://localhost:4001/public/documents/test-abc-123.png",
    });
    expect(result.Bucket).toBeDefined();
    expect(result.ETag).toBeDefined();
  });

  it("should handle string input and convert to buffer", async () => {
    const result = await service.uploadFile("simple string content", "text.txt");

    expect(mockStorageService.upload).toHaveBeenCalledWith(
      expect.any(Buffer),
      "text.txt",
      "documents",
    );
    expect(result.key).toBe("documents/test-abc-123.png");
  });

  it("should upload multiple files concurrently", async () => {
    const files = [
      { file: Buffer.from("file1"), key: "f1.pdf" },
      { file: Buffer.from("file2"), key: "f2.pdf" },
    ];

    const results = await service.uploadMultipleFiles(files);

    expect(results).toHaveLength(2);
    expect(mockStorageService.upload).toHaveBeenCalledTimes(2);
  });
});

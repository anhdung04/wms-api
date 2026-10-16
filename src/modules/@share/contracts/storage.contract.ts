export type StorageFolder = 'documents' | 'download' | 'avatars' | string

export interface FileMetadata {
  key: string
  size?: number
  lastModified?: Date
}

/**
 * Port (Abstraction) cho dịch vụ lưu trữ file (Storage Adapter).
 * Sử dụng abstract class để dùng chính nó làm Injection Token trong NestJS.
 */
export abstract class StorageContract {
  /**
   * Tải file lên storage.
   * @param file Buffer của file.
   * @param fileName Tên file mong muốn.
   * @param folder Thư mục lưu trữ (mặc định là root).
   * @returns Promise chứa URL công khai và đường dẫn (key) của file.
   */
  abstract upload(file: Buffer, fileName: string, folder?: StorageFolder): Promise<{ fileUrl: string; key: string }>

  /**
   * Tải file lên storage bằng Readable stream để giảm peak memory khi upload file lớn.
   * @param stream Readable stream của file.
   * @param fileName Tên file mong muốn.
   * @param folder Thư mục lưu trữ (mặc định là root).
   * @returns Promise chứa URL công khai và đường dẫn (key) của file.
   */
  abstract uploadStream(stream: NodeJS.ReadableStream, fileName: string, folder?: StorageFolder): Promise<{ fileUrl: string; key: string }>

  /**
   * Lấy URL có chữ ký (signed URL) cho một file riêng tư.
   * @param key Đường dẫn (key) của file trong storage.
   * @param expires Thời gian hết hạn của URL (tính bằng giây).
   * @returns Promise chứa URL có chữ ký.
   */
  abstract getSignedUrl(key: string, expires?: number): Promise<string>

  /**
   * Tải nội dung của file dưới dạng Buffer.
   * @param key Đường dẫn (key) của file trong storage.
   * @returns Promise chứa Buffer của file.
   */
  abstract download(key: string): Promise<Buffer>

  /**
   * Liệt kê các file trong một thư mục.
   * @param folderPath Đường dẫn thư mục.
   * @returns Promise chứa danh sách thông tin metadata các file.
   */
  abstract listFiles(folderPath: string): Promise<FileMetadata[]>
}

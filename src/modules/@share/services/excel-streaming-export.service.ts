import { Inject, Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { createReadStream } from 'fs';
import { promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { StorageContract } from '../contracts/storage.contract';

@Injectable()
export class ExcelStreamingExportService {
  constructor(
    @Inject(StorageContract)
    private readonly storageService: StorageContract,
  ) {}

  private createTempFilePath(prefix: string): string {
    return path.join(
      os.tmpdir(),
      `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.xlsx`,
    );
  }

  private async uploadStreamingWorkbook(
    filePath: string,
    fileName: string,
  ): Promise<{ fileUrl: string }> {
    const stream = createReadStream(filePath);
    const { key } = await this.storageService.uploadStream(stream, fileName);
    const signedUrl = await this.storageService.getSignedUrl(key, 300);
    return { fileUrl: signedUrl };
  }

  async createAndUpload(params: {
    sheetName: string;
    filePrefix: string;
    uploadName: string;
    columns: Partial<ExcelJS.Column>[];
    writer: (worksheet: any) => Promise<void>;
  }): Promise<{ fileUrl: string }> {
    const { sheetName, filePrefix, uploadName, columns, writer } = params;
    const tempFilePath = this.createTempFilePath(filePrefix);
    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
      filename: tempFilePath,
      useStyles: false,
      useSharedStrings: false,
    });
    const worksheet = workbook.addWorksheet(sheetName);
    worksheet.columns = columns as ExcelJS.Column[];

    try {
      await writer(worksheet);
      await workbook.commit();
      return await this.uploadStreamingWorkbook(tempFilePath, uploadName);
    } finally {
      await fs.unlink(tempFilePath).catch(() => null);
    }
  }
}

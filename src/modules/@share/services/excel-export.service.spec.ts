import { Readable } from 'stream';
import { StorageContract } from '../contracts/storage.contract';
import { ExcelStreamingExportService } from './excel-streaming-export.service';
import { PagedExportRunnerService } from './paged-export-runner.service';

describe('Excel Export Engine (Streaming & Paged Runner)', () => {
  describe('PagedExportRunnerService', () => {
    it('should paginate through items and stop when items < batchSize', async () => {
      const runner = new PagedExportRunnerService();
      const mockData = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));

      const pagesFetched: number[] = [];
      const collected: any[] = [];

      await runner.run({
        batchSize: 10,
        fetchPage: async (pageIndex, pageSize) => {
          pagesFetched.push(pageIndex);
          const start = (pageIndex - 1) * pageSize;
          return mockData.slice(start, start + pageSize);
        },
        onPage: async (items, pageIndex) => {
          collected.push(...items);
        },
      });

      expect(pagesFetched).toEqual([1, 2, 3]);
      expect(collected.length).toBe(25);
      expect(collected[0].id).toBe(1);
      expect(collected[24].id).toBe(25);
    });

    it('should handle empty dataset cleanly', async () => {
      const runner = new PagedExportRunnerService();
      let called = false;

      await runner.run({
        batchSize: 50,
        fetchPage: async () => [],
        onPage: async (items) => {
          called = true;
          expect(items).toEqual([]);
        },
      });

      expect(called).toBe(true);
    });
  });

  describe('ExcelStreamingExportService', () => {
    let storageService: jest.Mocked<StorageContract>;
    let service: ExcelStreamingExportService;

    beforeEach(() => {
      storageService = {
        upload: jest.fn(),
        uploadStream: jest.fn().mockImplementation(async (stream: Readable) => {
          await new Promise((resolve) => {
            stream.on('open', resolve);
            stream.on('error', resolve);
          });
          stream.destroy();
          return {
            key: 'test/export_123.xlsx',
            url: 'http://localhost:4001/public/test/export_123.xlsx',
          };
        }),
        getSignedUrl: jest.fn().mockResolvedValue('http://localhost:4001/public/test/export_123.xlsx?signed=true'),
        download: jest.fn(),
        listFiles: jest.fn(),
      };

      service = new ExcelStreamingExportService(storageService);
    });

    it('should create streaming workbook, write rows, upload stream, and return signed url', async () => {
      const result = await service.createAndUpload({
        sheetName: 'TestSheet',
        filePrefix: 'test_export',
        uploadName: 'exports/test.xlsx',
        columns: [
          { header: 'ID', key: 'id', width: 10 },
          { header: 'Name', key: 'name', width: 20 },
        ],
        writer: async (worksheet) => {
          worksheet.addRow({ id: 1, name: 'Product A' }).commit();
          worksheet.addRow({ id: 2, name: 'Product B' }).commit();
        },
      });

      expect(storageService.uploadStream).toHaveBeenCalledWith(
        expect.any(Readable),
        'exports/test.xlsx',
      );
      expect(storageService.getSignedUrl).toHaveBeenCalledWith(
        'test/export_123.xlsx',
        300,
      );
      expect(result).toEqual({
        fileUrl: 'http://localhost:4001/public/test/export_123.xlsx?signed=true',
      });
    });
  });
});

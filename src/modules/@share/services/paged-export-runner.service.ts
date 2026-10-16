import { Injectable } from '@nestjs/common';

@Injectable()
export class PagedExportRunnerService {
  async run<T>(params: {
    batchSize: number;
    startPage?: number;
    fetchPage: (pageIndex: number, pageSize: number) => Promise<T[]>;
    onPage: (items: T[], pageIndex: number, pageSize: number) => Promise<void>;
  }): Promise<void> {
    const { batchSize, fetchPage, onPage } = params;
    let pageIndex = params.startPage ?? 1;

    while (true) {
      const items = await fetchPage(pageIndex, batchSize);
      await onPage(items, pageIndex, batchSize);
      if (items.length < batchSize) break;
      pageIndex += 1;
    }
  }
}

import type { TablePaginationConfig } from 'antd';

interface CommonPaginationProps {
  current: number;
  pageSize: number;
  total: number;
  onChange: (page: number, pageSize: number) => void;
  showSizeChanger?: boolean;
  showQuickJumper?: boolean;
  pageSizeOptions?: (string | number)[];
  showTotal?: (total: number, range: [number, number]) => string;
}

export function CommonPagination({
  current,
  pageSize,
  total,
  onChange,
  showSizeChanger = true,
  showQuickJumper = true,
  pageSizeOptions = [10, 15, 20, 50, 100],
  showTotal = (itemTotal, range) =>
    `${range[0]}-${range[1]} of ${itemTotal} items`,
}: CommonPaginationProps): TablePaginationConfig {
  return {
    current,
    pageSize,
    total,
    showSizeChanger,
    showQuickJumper,
    showTotal,
    pageSizeOptions,
    onChange,
    responsive: true,
  };
}

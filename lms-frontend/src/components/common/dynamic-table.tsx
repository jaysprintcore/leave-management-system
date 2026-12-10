import { Empty, Spin, Table as AntTable } from 'antd';
import type { TableColumnsType, TableProps } from 'antd';

import { ErrorDisplay } from './error-display';

interface DynamicTableProps<T extends object>
  extends Omit<TableProps<T>, 'columns' | 'dataSource'> {
  columns: TableColumnsType<T>;
  data: T[];
  loading?: boolean;
  error?: string | null;
  emptyText?: string;
  onRetry?: () => void;
  showErrorRetry?: boolean;
}

export function DynamicTable<T extends object>({
  columns,
  data,
  loading = false,
  error = null,
  emptyText = 'No data found',
  onRetry,
  showErrorRetry = true,
  pagination = false,
  ...tableProps
}: DynamicTableProps<T>) {
  if (error) {
    return (
      <ErrorDisplay
        description="Error loading data"
        emptyStyle={{ marginBottom: 32, marginTop: 32 }}
        error={error}
        onRetry={showErrorRetry ? onRetry : undefined}
        showRetryButton={showErrorRetry}
        useCard={false}
      />
    );
  }

  return (
    <Spin spinning={loading} tip="Loading data...">
      <AntTable<T>
        className="w-full"
        columns={columns}
        dataSource={data}
        locale={{
          emptyText: (
            <Empty
              description={emptyText}
              style={{ marginBottom: 48, marginTop: 48 }}
            />
          ),
        }}
        pagination={pagination}
        scroll={{ x: 1200 }}
        {...tableProps}
      />
    </Spin>
  );
}

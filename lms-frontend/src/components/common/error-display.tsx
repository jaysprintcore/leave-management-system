import { Button, Card, Empty } from 'antd';
import type { CSSProperties } from 'react';

interface ErrorDisplayProps {
  error: string;
  description?: string;
  onRetry?: () => void;
  retryText?: string;
  showRetryButton?: boolean;
  useCard?: boolean;
  cardClassName?: string;
  emptyStyle?: CSSProperties;
  className?: string;
}

export function ErrorDisplay({
  error,
  description = 'An error occurred',
  onRetry,
  retryText = 'Try Again',
  showRetryButton = true,
  useCard = true,
  cardClassName,
  emptyStyle,
  className = '',
}: ErrorDisplayProps) {
  const content = (
    <Empty
      className={className}
      description={description}
      style={emptyStyle}
    >
      <div className="text-center">
        <p className="mb-4 font-medium text-red-600">{error}</p>
        {showRetryButton && onRetry && (
          <Button onClick={onRetry} type="primary">
            {retryText}
          </Button>
        )}
      </div>
    </Empty>
  );

  return useCard ? <Card className={cardClassName}>{content}</Card> : content;
}

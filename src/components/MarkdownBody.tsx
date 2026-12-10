import { memo } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownBodyProps {
  children: string;
  className?: string;
}

/** 피드 카드·상세·컴포저 미리보기 공용 마크다운 렌더러 (본문이 같으면 재파싱하지 않음). */
export const MarkdownBody = memo(function MarkdownBody({ children, className }: MarkdownBodyProps) {
  return (
    <div className={className}>
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          img: ({ node: _node, ...props }) => <img {...props} loading="lazy" decoding="async" />,
        }}
      >
        {children}
      </Markdown>
    </div>
  );
});

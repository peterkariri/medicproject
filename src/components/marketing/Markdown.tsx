import { Fragment, type ReactNode } from 'react';
import { safeHref } from '@/lib/markdown';

/**
 * A small Markdown subset, rendered to React elements.
 *
 * Deliberately not a Markdown-to-HTML library. Every such library passes raw
 * HTML in the source straight through, which would mean sanitising the output
 * and handing it to `dangerouslySetInnerHTML` — one missed case away from
 * stored XSS on a platform whose other tables hold health professionals'
 * personal data. Building React nodes instead makes injection structurally
 * impossible: there is no path from post text to markup.
 *
 * Supported: headings, paragraphs, bold, italic, inline code, fenced code,
 * links, images, unordered and ordered lists, blockquotes, horizontal rules.
 * Anything else renders as literal text, which is the safe failure.
 */

const INLINE = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_|\[[^\]]*\]\([^)]*\))/g;

function inline(text: string, keyPrefix: string): ReactNode[] {
  return text.split(INLINE).filter(Boolean).map((token, i) => {
    const key = `${keyPrefix}-${i}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      return (
        <code key={key} className="rounded bg-surface-container-high px-1.5 py-0.5 text-[0.9em]">
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith('**') && token.endsWith('**')) {
      return <strong key={key}>{token.slice(2, -2)}</strong>;
    }
    if ((token.startsWith('*') && token.endsWith('*')) || (token.startsWith('_') && token.endsWith('_'))) {
      return <em key={key}>{token.slice(1, -1)}</em>;
    }
    const link = token.match(/^\[([^\]]*)\]\(([^)]*)\)$/);
    if (link) {
      const href = safeHref(link[2] ?? '');
      const label = link[1] || href || '';
      if (!href) return <Fragment key={key}>{token}</Fragment>;
      const external = /^https?:\/\//i.test(href);
      return (
        <a
          key={key}
          href={href}
          {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          className="font-semibold text-primary underline-offset-2 hover:underline"
        >
          {label}
        </a>
      );
    }
    return <Fragment key={key}>{token}</Fragment>;
  });
}

export function Markdown({ source }: { source: string }) {
  const blocks: ReactNode[] = [];
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';

    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code — taken first so nothing inside it is parsed as Markdown.
    if (line.trimStart().startsWith('```')) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? '').trimStart().startsWith('```')) {
        body.push(lines[i] ?? '');
        i++;
      }
      i++;
      blocks.push(
        <pre
          key={key++}
          className="my-5 overflow-x-auto rounded-2xl bg-surface-container-high p-4 text-label-sm leading-relaxed"
        >
          <code>{body.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      blocks.push(<hr key={key++} className="my-8 border-outline-variant/40" />);
      i++;
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = heading[1]!.length;
      const text = heading[2] ?? '';
      const sizes = ['text-[28px]', 'text-[22px]', 'text-[18px]', 'text-[16px]'];
      const Tag = (['h2', 'h3', 'h4', 'h5'] as const)[level - 1]!;
      blocks.push(
        <Tag key={key++} className={`mt-8 font-display font-bold text-on-surface ${sizes[level - 1]}`}>
          {inline(text, `h${key}`)}
        </Tag>,
      );
      i++;
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i] ?? '')) {
        body.push((lines[i] ?? '').replace(/^\s*>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={key++}
          className="my-6 border-l-2 border-primary/50 pl-5 text-body-lg italic text-on-surface-variant"
        >
          {inline(body.join(' '), `q${key}`)}
        </blockquote>,
      );
      continue;
    }

    const bullet = /^\s*[-*]\s+/;
    const numbered = /^\s*\d+\.\s+/;
    if (bullet.test(line) || numbered.test(line)) {
      const ordered = numbered.test(line);
      const pattern = ordered ? numbered : bullet;
      const items: string[] = [];
      while (i < lines.length && pattern.test(lines[i] ?? '')) {
        items.push((lines[i] ?? '').replace(pattern, ''));
        i++;
      }
      const List = ordered ? 'ol' : 'ul';
      blocks.push(
        <List
          key={key++}
          className={`my-5 flex flex-col gap-2 pl-6 text-body-md leading-relaxed text-on-surface-variant ${
            ordered ? 'list-decimal' : 'list-disc'
          }`}
        >
          {items.map((item, n) => (
            <li key={n}>{inline(item, `li${key}-${n}`)}</li>
          ))}
        </List>,
      );
      continue;
    }

    // Paragraph: consume until a blank line or the start of another block.
    const para: string[] = [];
    while (
      i < lines.length &&
      (lines[i] ?? '').trim() &&
      !/^\s*(#{1,4}\s|>|[-*]\s|\d+\.\s|```|-{3,}\s*$)/.test(lines[i] ?? '')
    ) {
      para.push(lines[i] ?? '');
      i++;
    }
    blocks.push(
      <p key={key++} className="my-5 text-body-md leading-relaxed text-on-surface-variant">
        {inline(para.join(' '), `p${key}`)}
      </p>,
    );
  }

  return <div className="max-w-none">{blocks}</div>;
}

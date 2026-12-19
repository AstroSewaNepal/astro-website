'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Bold, Heading1, Heading2, Italic, List, ListOrdered, Underline } from 'lucide-react';
import clsx from 'clsx';

import { sanitizeRemedyHtml } from '@/components/remedies/remedy-description';

type Tool = {
  id: string;
  label: string;
  icon: typeof Bold;
  run: () => void;
  active: () => boolean;
};

const block = () =>
  String(document.queryCommandValue('formatBlock') ?? '')
    .toLowerCase()
    .replace(/[<>]/g, '');

const heading = (tag: 'h1' | 'h2') => () =>
  document.execCommand('formatBlock', false, block() === tag ? 'p' : tag);

const TOOLS: Tool[] = [
  {
    id: 'h1',
    label: 'Heading 1',
    icon: Heading1,
    run: heading('h1'),
    active: () => block() === 'h1',
  },
  {
    id: 'h2',
    label: 'Heading 2',
    icon: Heading2,
    run: heading('h2'),
    active: () => block() === 'h2',
  },
  ...(
    [
      ['bold', 'Bold', Bold],
      ['italic', 'Italic', Italic],
      ['underline', 'Underline', Underline],
      ['insertUnorderedList', 'Bullet list', List],
      ['insertOrderedList', 'Numbered list', ListOrdered],
    ] as const
  ).map(([command, label, icon]) => ({
    id: command,
    label,
    icon,
    run: () => document.execCommand(command),
    active: () => document.queryCommandState(command),
  })),
];

/**
 * The app's description editor (pell: headings, bold, italic, underline, lists) as a small editable box, with no
 * editor library. Pasted text arrives plain, so formatting from other sites doesn't come along. The HTML it gives is
 * cleaned again by the backend when saved and by the shop before it is shown.
 */
export function RichTextEditor({
  id,
  initialHtml,
  onChange,
  invalid,
  placeholder,
  describedBy,
}: {
  id: string;
  /** Read once, when the editor mounts. */
  initialHtml: string;
  onChange: (html: string) => void;
  invalid?: boolean;
  placeholder?: string;
  describedBy?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Record<string, boolean>>({});
  const [empty, setEmpty] = useState(true);

  const read = useCallback(() => {
    const node = box.current;
    if (!node) return;
    const text = node.textContent?.trim() ?? '';
    setEmpty(!text && !node.querySelector('li'));
    onChange(text || node.querySelector('li') ? node.innerHTML : '');
  }, [onChange]);

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    node.innerHTML = sanitizeRemedyHtml(initialHtml);
    setEmpty(!(node.textContent?.trim() ?? ''));
    // New lines become paragraphs (not <div>s), like the shop expects.
    document.execCommand('defaultParagraphSeparator', false, 'p');
    // Mount only: later typing is the editor's own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Light up the toolbar buttons for the text under the cursor.
  useEffect(() => {
    const update = () => {
      const node = box.current;
      const selection = document.getSelection();
      if (!node || !selection?.anchorNode || !node.contains(selection.anchorNode)) return;
      setActive(Object.fromEntries(TOOLS.map(t => [t.id, t.active()])));
    };
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, []);

  const runTool = (tool: Tool) => {
    box.current?.focus();
    tool.run();
    setActive(Object.fromEntries(TOOLS.map(t => [t.id, t.active()])));
    read();
  };

  return (
    <div
      className={clsx(
        'overflow-hidden rounded-[8px] border bg-[#FFFCFC] focus-within:border-app-primary-800',
        invalid ? 'border-[#FF2100]' : 'border-[#B2B2B2]',
      )}
    >
      <div
        role="toolbar"
        aria-label="Text formatting"
        aria-controls={id}
        className="flex justify-center gap-1 overflow-x-auto border-b border-[#B2B2B2] px-2 py-0.5 [scrollbar-width:none]"
      >
        {TOOLS.map(tool => (
          <button
            key={tool.id}
            type="button"
            aria-label={tool.label}
            aria-pressed={!!active[tool.id]}
            title={tool.label}
            // Keep the selection in the editor while clicking.
            onMouseDown={e => e.preventDefault()}
            onClick={() => runTool(tool)}
            className={clsx(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] transition-colors',
              active[tool.id] ? 'bg-primary text-white' : 'text-primary hover:bg-app-primary-100',
            )}
          >
            <tool.icon className="h-4 w-4" aria-hidden />
          </button>
        ))}
      </div>
      <div className="relative">
        {empty && placeholder ? (
          <span
            aria-hidden
            className="pointer-events-none absolute left-3 top-2 font-raleway text-[14px] leading-4 text-[#7F7F7F]"
          >
            {placeholder}
          </span>
        ) : null}
        <div
          ref={box}
          id={id}
          role="textbox"
          aria-multiline
          aria-label="Description"
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          contentEditable
          suppressContentEditableWarning
          onInput={read}
          onBlur={read}
          onPaste={e => {
            e.preventDefault();
            document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
          }}
          onDrop={e => e.preventDefault()}
          className="min-h-[104px] px-3 py-2 font-raleway text-[14px] leading-[1.45] text-[#333333] outline-none [&_h1]:mb-1.5 [&_h1]:text-[20px] [&_h1]:font-bold [&_h2]:mb-1 [&_h2]:text-[18px] [&_h2]:font-bold [&_li]:mb-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-1.5 [&_ul]:list-disc [&_ul]:pl-5"
        />
      </div>
    </div>
  );
}

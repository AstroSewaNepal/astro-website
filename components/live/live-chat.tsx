'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSession } from 'next-auth/react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import clsx from 'clsx';
import { Ban, Flag, Gift, MessageCircle, SendHorizontal } from 'lucide-react';

import { BlockDialog } from '@/components/moderation/block-dialog';
import { ReportDialog } from '@/components/moderation/report-dialog';
import { MAX_CHAT_TEXT_LENGTH } from '@/lib/live/messages';
import type { LiveFeedItem } from '@/lib/live/ui';

type Comment = Extract<LiveFeedItem, { kind: 'comment' }>;

/** Over the video (phone) the bubbles are dark; on the desktop chat panel they sit on a light card. */
export type ChatTone = 'dark' | 'light';

/** The app's LiveCommentsFeed: bubbles with the sender's initial, newest at the bottom, gift lines with a gold border. */
export function LiveChatFeed({
  items,
  className,
  tone = 'dark',
  roomName,
}: {
  items: LiveFeedItem[];
  className?: string;
  tone?: ChatTone;
  /** Set when comments can be reported/blocked (the app's long-press on a comment). */
  roomName?: string;
}) {
  const { data: session } = useSession();
  const me = session?.user?.id;
  const [action, setAction] = useState<{ kind: 'report' | 'block'; comment: Comment } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const onScroll = () => {
    const el = list.current;
    if (!el) return;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
  };
  // New lines scroll into view unless the person scrolled up to read.
  useEffect(() => {
    const el = list.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [items]);

  const dark = tone === 'dark';
  return (
    <div
      ref={list}
      onScroll={onScroll}
      className={clsx('flex flex-col gap-1.5 overflow-y-auto overscroll-contain pr-1 [scrollbar-width:none]', className)}
      aria-live="polite"
      aria-label="Live chat"
    >
      {/* New lines sit at the bottom (the first one pushes down from the top), like a chat. */}
      {items.map((item, i) =>
        item.kind === 'gift' ? (
          <div
            key={item.id}
            className={clsx(
              'flex w-fit max-w-full items-center gap-1.5 rounded-full border border-[#D4A017] px-3 py-1.5 font-app text-[12px]',
              dark ? 'bg-black/40 text-white' : 'bg-[#fff6dc] text-[#4a1a1a]',
              i === 0 && 'mt-auto',
            )}
          >
            {item.giftImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.giftImageUrl} alt="" className="h-5 w-5 rounded object-cover" />
            ) : (
              <Gift className="h-4 w-4 text-[#D4A017]" aria-hidden />
            )}
            <span>
              <span className="font-semibold">{item.name}</span> sent a {item.giftTitle}
            </span>
          </div>
        ) : item.kind === 'join' ? (
          <div
            key={item.id}
            className={clsx(
              // shrink-0: a clipped line may be squashed flat by the column once the feed is full.
              'w-fit max-w-full shrink-0 truncate rounded-full px-3 py-1 font-app text-[12px]',
              dark ? 'bg-black/35 text-white/85' : 'bg-white/60 text-[#6d3b2a]',
              i === 0 && 'mt-auto',
            )}
          >
            <span className="font-semibold">{item.name}</span> joined
          </div>
        ) : (
          <CommentLine
            key={item.id}
            item={item}
            first={i === 0}
            dark={dark}
            // Logged in, someone else's comment (the app's rule: no actions on your own).
            onAction={roomName && me && item.senderId && item.senderId !== me ? kind => setAction({ kind, comment: item }) : undefined}
          />
        ),
      )}
      {action?.kind === 'report' && roomName ? (
        <ReportDialog
          title="Report comment"
          target={{
            targetType: 'LIVE_COMMENT',
            targetId: action.comment.id,
            reportedUserId: action.comment.senderId,
            contentSnapshot: action.comment.text,
            roomName,
          }}
          onClose={() => setAction(null)}
        />
      ) : null}
      {action?.kind === 'block' ? (
        <BlockDialog
          user={{ id: action.comment.senderId, name: action.comment.name }}
          open
          onOpenChange={open => {
            if (!open) setAction(null);
          }}
        />
      ) : null}
    </div>
  );
}

/** One comment bubble; with `onAction` it opens Report / Block (the app's long-press sheet). */
function CommentLine({
  item,
  first,
  dark,
  onAction,
}: {
  item: Comment;
  first: boolean;
  dark: boolean;
  onAction?: (kind: 'report' | 'block') => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pressAt = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => () => clearTimeout(holdTimer.current), []);
  const bubble = (
    <>
      <span className="mt-0.5 flex h-[25px] w-[25px] shrink-0 items-center justify-center rounded-full bg-primary font-app text-[12px] font-bold text-white">
        {item.name.charAt(0).toUpperCase()}
      </span>
      <div className={clsx('min-w-0 rounded-2xl px-3 py-1 text-left', dark ? 'bg-black/45' : 'bg-white/70')}>
        <div className="flex items-center gap-1.5">
          <span className={clsx('truncate font-app text-[12px] font-bold', dark ? 'text-white/85' : 'text-[#6d3b2a]')}>{item.name}</span>
          {item.isHost ? (
            <span className="rounded-full bg-primary px-1.5 font-app text-[9px] font-bold tracking-wide text-white">
              Host
            </span>
          ) : null}
        </div>
        <div className={clsx('my-px h-px', dark ? 'bg-white/20' : 'bg-[#BE7B71]/40')} />
        <p className={clsx('break-words font-app text-[13px] leading-[17px]', dark ? 'text-white' : 'text-[#1C1C1C]')}>{item.text}</p>
      </div>
    </>
  );
  const rowClass = clsx('flex max-w-full items-start gap-2', first && 'mt-auto');
  if (!onAction) return <div className={rowClass}>{bubble}</div>;
  const endHold = () => {
    clearTimeout(holdTimer.current);
    pressAt.current = null;
  };
  const menuItem =
    'flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 font-app text-[15px] text-primary outline-none data-[highlighted]:bg-primary/10';
  return (
    <DropdownMenu.Root modal={false} open={menuOpen} onOpenChange={setMenuOpen}>
      {/* Like the app's comment (onLongPress): a tap does nothing, holding it for half a second opens the menu.
          A right-click opens it too, and the keyboard still does (Enter on the row). */}
      <DropdownMenu.Trigger
        className={clsx(rowClass, 'w-fit select-none outline-none [-webkit-touch-callout:none]')}
        aria-label={`Options for ${item.name}'s comment. Hold to open`}
        onPointerDown={e => {
          // Stops the menu's own open-on-press.
          e.preventDefault();
          if (e.button !== 0) return;
          pressAt.current = { x: e.clientX, y: e.clientY };
          clearTimeout(holdTimer.current);
          holdTimer.current = setTimeout(() => setMenuOpen(true), 500);
        }}
        onPointerMove={e => {
          // Scrolling the chat is not a hold.
          const from = pressAt.current;
          if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) endHold();
        }}
        onPointerUp={endHold}
        onPointerLeave={endHold}
        onPointerCancel={endHold}
        onContextMenu={e => {
          e.preventDefault();
          endHold();
          setMenuOpen(true);
        }}
      >
        {bubble}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={4}
          className="z-[95] min-w-[170px] rounded-xl border border-[#720A0B]/30 bg-[#FAF6E3] p-1.5 shadow-lg"
        >
          <DropdownMenu.Item onSelect={() => onAction('report')} className={menuItem}>
            <Flag className="h-4 w-4" aria-hidden />
            Report comment
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 border-t border-dashed border-[#720A0B]/30" />
          <DropdownMenu.Item onSelect={() => onAction('block')} className={clsx(menuItem, 'text-[#B5655F]')}>
            <Ban className="h-4 w-4" aria-hidden />
            Block {item.name}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** The app's message bar: a pill with the chat icon, the text and a send arrow. */
export function LiveComposer({
  onSend,
  disabled,
  className,
  tone = 'dark',
}: {
  onSend: (text: string) => boolean;
  disabled?: boolean;
  className?: string;
  tone?: ChatTone;
}) {
  const [text, setText] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (onSend(text)) setText('');
  };
  const dark = tone === 'dark';
  return (
    <form
      onSubmit={submit}
      className={clsx(
        'flex items-center gap-2 rounded-full',
        // Dark (over the video): the app's LiveMessageBar, 12 x 4 padding around its 32px send button.
        dark ? 'bg-black/[0.78] px-3 py-1' : 'border border-[#BE7B71] bg-white py-1 pl-3 pr-1',
        className,
      )}
    >
      {dark ? (
        // The app's own glyph.
        <span aria-hidden className="mr-0.5 shrink-0 text-[18px] leading-none">
          💬
        </span>
      ) : (
        <MessageCircle className="h-5 w-5 shrink-0 text-primary" aria-hidden />
      )}
      <input
        value={text}
        onChange={e => setText(e.target.value)}
        maxLength={MAX_CHAT_TEXT_LENGTH}
        disabled={disabled}
        placeholder="Write message here..."
        aria-label="Message"
        enterKeyHint="send"
        className={clsx(
          'min-w-0 flex-1 bg-transparent font-app focus:outline-none',
          // 16px, not the app's 14: an iPhone zooms the page when a smaller field is focused.
          dark
            ? 'h-8 text-[16px] text-white/75 placeholder:text-white/55'
            : 'h-9 text-[15px] text-[#1C1C1C] placeholder:text-[#8a7a6a]',
        )}
      />
      <button
        type="submit"
        disabled={disabled || !text.trim()}
        aria-label="Send"
        // Keeps the text box focused on tap, so the keyboard and the full-width bar stay put while sending.
        onMouseDown={e => e.preventDefault()}
        className={clsx(
          // Grey while the box is empty, highlighted once there is something to send.
          'flex shrink-0 items-center justify-center rounded-full transition-colors duration-150',
          // The liked heart's bright red on the dark pill: the maroon primary disappears on it.
          dark ? 'h-8 w-8 text-white/35 enabled:text-[#FF3B30]' : 'h-9 w-9 text-[#8a7a6a]/60 enabled:text-primary',
        )}
      >
        {dark ? (
          <span aria-hidden className="text-[18px] leading-none">
            ➤
          </span>
        ) : (
          <SendHorizontal className="h-5 w-5" aria-hidden />
        )}
      </button>
    </form>
  );
}

'use client';

import { useQueryClient } from '@tanstack/react-query';

import { ModerationMenu } from '@/components/moderation/moderation-menu';

/**
 * The ⋮ on an astrologer's card in the Astro Connect list (boss, 2026-12-18) and on My Consultations' cards: the same
 * Report / Block menu and dialogs as the ⋮ on the astrologer's profile. Renders nothing for guests and on the astrologer's own card.
 * After a block the lists are fetched again, so the blocked astrologer drops out of them.
 */
export function AstrologerCardMenu({
  astrologerUserId,
  name,
  triggerClassName,
  extra,
  children,
}: {
  astrologerUserId: string;
  name: string;
  triggerClassName?: string;
  /** One more action above Report (My Following: Unfollow). */
  extra?: React.ComponentProps<typeof ModerationMenu>['extra'];
  /** The trigger's own icon in place of the default ⋮ (the consultation cards use the app's glyph). */
  children?: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  return (
    <ModerationMenu
      report={{
        title: 'Report astrologer',
        target: {
          targetType: 'ASTROLOGER',
          targetId: astrologerUserId,
          reportedUserId: astrologerUserId,
        },
      }}
      block={{
        userId: astrologerUserId,
        name,
        onBlocked: () => void queryClient.invalidateQueries({ queryKey: ['astrologers'] }),
      }}
      label={`More options for ${name}`}
      triggerClassName={triggerClassName}
      extra={extra}
    >
      {children}
    </ModerationMenu>
  );
}

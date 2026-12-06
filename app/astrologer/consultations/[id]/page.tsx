import type { Metadata, Viewport } from 'next';

import { ConsultationChat } from '@/components/chat/consultation-chat';

export const metadata: Metadata = { title: 'Chat' };

/** Same as the client's chat page (app/client/consultations/[id]): the phone chat lifts with the keyboard. */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff',
  interactiveWidget: 'resizes-content',
};

type Props = { params: Promise<{ id: string }> };

/** A booking's chat on the astrologer's side, opened from Home (the app's chat screen in its astrologer role). */
export default async function AstrologerConsultationChatPage({ params }: Props) {
  const { id } = await params;
  return <ConsultationChat key={id} bookingId={id} role="astrologer" />;
}

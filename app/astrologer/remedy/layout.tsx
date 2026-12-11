import { AstrologerRemedyPaths } from '@/components/remedies/remedy-paths';

/** A product opened from the astrologer's Remedies tab (no cart, links stay in their area). */
export default function AstrologerRemedyLayout({ children }: { children: React.ReactNode }) {
  return <AstrologerRemedyPaths>{children}</AstrologerRemedyPaths>;
}

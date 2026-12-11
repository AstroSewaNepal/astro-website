import { AstrologerRemedyPaths } from '@/components/remedies/remedy-paths';

/** The astrologer's Remedies tab: the shop's pages, with links kept under /astrologer/remedies. */
export default function AstrologerRemediesLayout({ children }: { children: React.ReactNode }) {
  return <AstrologerRemedyPaths>{children}</AstrologerRemedyPaths>;
}

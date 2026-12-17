import { BackChevron } from '@/components/account/subpage-back';
import Link from 'next/link';
import { Ban, Trash2 } from 'lucide-react';

import type { PrivateKind } from '@/lib/account/nav';
import { SECURITY_SECTIONS, settingsPaths } from '@/lib/account/settings';

const buttonClass =
  'flex h-[56px] w-full items-center justify-center gap-3 rounded-full border bg-app-secondary font-app text-[18px]';

/** Security (Figma Setting/Delete-Account 1138, the app's SecurityScreen): what we do with data, then account actions. */
export function SecurityInfo({ kind }: { kind: PrivateKind }) {
  return (
    <div className="mx-auto w-full max-w-[640px]">
      <h1 className="mb-6 text-center text-[28px] font-normal text-primary lg:text-[34px]">
        <BackChevron className="mr-1 align-middle" />
        Security
      </h1>

      <div className="flex flex-col gap-6">
        {SECURITY_SECTIONS.map(section => (
          <section key={section.title}>
            <h2 className="font-app text-[17px] font-medium text-app-primary-800">
              {section.title}
            </h2>
            <p className="mt-2 font-app text-[16px] leading-relaxed text-app-neutral-700">
              {section.content}
            </p>
            {section.link ? (
              <Link
                href={section.link.href}
                className="mt-1 inline-block font-app text-[15px] text-primary underline"
              >
                {section.link.label}
              </Link>
            ) : null}
          </section>
        ))}
      </div>

      <div className="mt-8 flex flex-col gap-3">
        <Link
          href={settingsPaths(kind).blockedUsers}
          className={`${buttonClass} border-app-primary-800 text-app-primary-800`}
        >
          <Ban className="h-5 w-5" aria-hidden />
          Blocked users
        </Link>
        <Link
          href={settingsPaths(kind).deleteAccount}
          className={`${buttonClass} border-app-primary-400 text-app-primary-400`}
        >
          <Trash2 className="h-5 w-5" aria-hidden />
          Delete your Account
        </Link>
      </div>
    </div>
  );
}

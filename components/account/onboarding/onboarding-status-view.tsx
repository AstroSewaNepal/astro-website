import { Check, X } from 'lucide-react';
import clsx from 'clsx';

import { SignOutButton } from './sign-out-button';

type Step = {
  label: string;
  title: string;
  description: string[];
  pill: string;
  current: boolean;
  outcomes?: { title: string; description: string; positive: boolean }[];
};

// The app's text (astrologerOnboardingStatus in ap src/i18n/en.ts); Figma's timeline look.
const STEPS: Step[] = [
  {
    label: 'STEP 1 OF 2',
    title: 'Profile under review',
    description: [
      'Your profile has been received and is currently being reviewed by our team.',
      'We will contact you directly using the email address or phone number you provided during registration to schedule a short interview with our team.',
    ],
    pill: 'Interview being scheduled',
    current: true,
  },
  {
    label: 'STEP 2 OF 2',
    title: 'Final decision & activation',
    description: [
      'Once your interview is complete, our team will carefully evaluate your application and experience.',
    ],
    pill: 'Awaiting outcome',
    current: false,
    outcomes: [
      {
        title: 'If selected',
        description:
          'You will receive an approval email along with your contract documentation for review and signing. Once signed and verified, your profile will be activated and you will be ready to start consulting.',
        positive: true,
      },
      {
        title: 'If not selected',
        description:
          'You will receive a rejection email with a clear reason. You are welcome to reapply after addressing the feedback or improving your profile and credentials.',
        positive: false,
      },
    ],
  },
];

/** After sign-up, until an admin decides (the app's OnboardingStatus screen). */
export function OnboardingStatusView() {
  return (
    <section className="mx-auto w-full max-w-[1100px]">
      <div className="grid gap-8 rounded-3xl bg-[#f7f1df] px-5 py-8 lg:grid-cols-[1fr_1.2fr] lg:gap-12 lg:px-14 lg:py-14">
        <div className="lg:self-center">
          <h1 className="text-[28px] text-[#4a1a1a] lg:text-[34px]">
            Track Your Onboarding Status
          </h1>
          <p className="mt-3 text-[16px] text-[#6d6d6d] lg:text-[17px]">
            Thank you for signing up as an astrologer. Here is what happens next.
          </p>
          <SignOutButton className="mt-8 hidden lg:flex" />
        </div>

        <ol className="flex flex-col">
          {STEPS.map((step, i) => {
            const last = i === STEPS.length - 1;
            return (
              <li key={step.title} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <span
                    className={clsx(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-primary',
                      step.current ? 'bg-primary text-white' : 'bg-transparent',
                    )}
                    aria-hidden
                  >
                    {step.current ? <Check className="h-4 w-4" strokeWidth={3} /> : null}
                  </span>
                  {last ? null : (
                    <span className="my-1 w-0 flex-1 border-l-2 border-dashed border-primary/40" />
                  )}
                </div>

                <div className={clsx('min-w-0 flex-1', !last && 'pb-8')}>
                  <p className="text-xs font-semibold tracking-wide text-primary">{step.label}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h2 className="text-[20px] text-[#4a1a1a] lg:text-[24px]">{step.title}</h2>
                    <span
                      className={clsx(
                        'rounded-full px-3 py-0.5 text-xs font-semibold',
                        step.current
                          ? 'border border-[#c9837a] bg-[#ffe8b1] text-primary'
                          : 'bg-primary text-white',
                      )}
                    >
                      {step.pill}
                    </span>
                  </div>
                  {step.description.map(text => (
                    <p key={text} className="mt-2 text-[15px] text-[#4a1a1a] lg:text-[16px]">
                      {text}
                    </p>
                  ))}
                  {step.outcomes ? (
                    <ul className="mt-4 flex flex-col gap-3 border-t border-[#611508]/15 pt-4">
                      {step.outcomes.map(o => (
                        <li key={o.title} className="flex gap-3">
                          <span
                            className={clsx(
                              'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                              o.positive ? 'bg-green-50 text-green-600' : 'bg-red-50 text-primary',
                            )}
                            aria-hidden
                          >
                            {o.positive ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <X className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div>
                            <p
                              className={clsx(
                                'text-[15px] font-semibold',
                                o.positive ? 'text-green-700' : 'text-primary',
                              )}
                            >
                              {o.title}
                            </p>
                            <p className="text-[14px] text-[#6d6d6d]">{o.description}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <SignOutButton className="mt-6 lg:hidden" />
    </section>
  );
}

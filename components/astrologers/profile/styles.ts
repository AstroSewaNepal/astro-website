// The astrologer profile's shared looks, taken from the app's AstrologerDetailScreen and AstrologerNewCard (boss,
// 2026-12-18): the web keeps its own layout here, but borders, weights, sizes and colours are the app's.

/** The app's card: 16 px corners, a primary400 line on cream; 8 px padding on phones as in the app. */
export const profileCard = 'rounded-2xl border border-app-primary-400 bg-app-secondary p-2 lg:p-4';

/** Section titles (the app's h4-semibold): 16/22 semibold in primary800. */
export const sectionTitle =
  'font-app text-[16px] font-semibold leading-[22px] text-app-primary-800 lg:text-[18px]';

/** The app's small Button: Raleway medium 16/22, 25 px corners, a 1.5 px primary800 line; 43 px tall with an icon. */
export const pillButton =
  'flex min-h-[43px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[25px] border-[1.5px] border-app-primary-800 font-raleway text-[16px] font-medium leading-[22px] active:opacity-70 max-[349px]:gap-1 max-[349px]:text-[14px]';
export const pillButtonPrimary = 'bg-app-primary-800 text-app-secondary';
export const pillButtonSecondary = 'text-app-primary-800';

/** Round icon buttons beside them (share, more): the app's outlined circle. */
export const circleButton =
  'flex h-[43px] w-[43px] shrink-0 items-center justify-center rounded-full border border-app-primary-400 text-app-primary-800';

/** Grey helper text (the app's GRAY_D6D). */
export const mutedText = 'font-app text-[14px] leading-5 text-[#6D6D6D]';

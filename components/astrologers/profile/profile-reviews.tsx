'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { Flag, Lock } from 'lucide-react';

import { mutedText, sectionTitle } from '@/components/astrologers/profile/styles';
import { RatingStars } from '@/components/astrologers/rating-stars';
import { ReportDialog } from '@/components/moderation/report-dialog';
import {
  averageRating,
  type RatingReview,
  reviewDate,
  topicAverages,
} from '@/lib/astrologers/profile';

const REVIEWS_SHOWN = 3;

/**
 * The app's AstrologerRatingSection: the title above a card (16 px corners, primary800 line, 16 px padding) with the
 * average in 40/52 bold over 16 px stars, and one 6 px bar per rated topic beside it.
 */
export function RatingsSummary({ reviews }: { reviews: RatingReview[] }) {
  const average = averageRating(reviews);
  const topics = topicAverages(reviews);
  return (
    <section>
      <h2 className={sectionTitle}>Ratings &amp; Reviews</h2>
      {reviews.length ? (
        <div className="mt-2 flex items-center gap-5 rounded-2xl border border-app-primary-800 bg-app-secondary p-4">
          <div className="flex w-20 shrink-0 flex-col items-center">
            <p className="font-app text-[40px] font-bold leading-[52px] text-app-primary-800">
              {average.toFixed(1)}
            </p>
            <RatingStars
              rating={average}
              size={16}
              gap={2}
              fullClassName="text-app-primary-400"
              emptyClassName="text-app-primary-200"
            />
            <p className="mt-1 whitespace-nowrap font-app text-[12px] leading-4 text-[#6D6D6D]">
              {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
            </p>
          </div>
          <ul className="min-w-0 flex-1">
            {topics.map(t => (
              <li
                key={t.topic}
                className="flex items-center gap-2 font-app text-[14px] font-semibold leading-5 text-app-neutral-800"
              >
                <span className="w-[100px] shrink-0 truncate">{t.topic}</span>
                <span className="h-1.5 max-w-[100px] flex-1 overflow-hidden rounded-[3px] bg-app-primary-200">
                  <span
                    className="block h-full rounded-[3px] bg-app-primary-800"
                    style={{ width: `${(t.rating / 5) * 100}%` }}
                  />
                </span>
                <span className="w-6 shrink-0 text-right">{t.rating.toFixed(1)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className={`${mutedText} mt-2 text-center`}>No ratings available.</p>
      )}
    </section>
  );
}

/**
 * The app's UserReviewsSection ("What others are saying"), with Report on other people's reviews: reviews 8 px apart
 * with a dashed primary800 line between them.
 */
export function ReviewsList({ reviews }: { reviews: RatingReview[] }) {
  const [showAll, setShowAll] = useState(false);
  const { data: session } = useSession();
  const me = session?.user?.id;
  const [reporting, setReporting] = useState<RatingReview | null>(null);
  const shown = showAll ? reviews : reviews.slice(0, REVIEWS_SHOWN);
  return (
    <section>
      <h2 className={`${sectionTitle} mb-4`}>What others are saying</h2>
      {reviews.length ? (
        <>
          <ul className="flex flex-col gap-2">
            {shown.map(review => (
              <ReviewItem
                key={review.reviewId}
                review={review}
                // Logged in, and not your own review (the app's rule).
                onReport={
                  me && review.user?._id && review.user._id !== me
                    ? () => setReporting(review)
                    : undefined
                }
              />
            ))}
          </ul>
          {reviews.length > REVIEWS_SHOWN ? (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAll(v => !v)}
                className="rounded-full bg-app-primary-800 px-6 py-2 font-app text-[14px] font-semibold leading-5 text-white active:opacity-80"
              >
                {showAll ? 'Show less' : 'Show more'}
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <p className={`${mutedText} text-center`}>Astrologer has not received any reviews yet.</p>
      )}
      {reporting?.user?._id ? (
        <ReportDialog
          title="Report review"
          target={{
            targetType: 'REVIEW',
            targetId: reporting.reviewId,
            reportedUserId: reporting.user._id,
            contentSnapshot: reporting.ratingMessage || undefined,
          }}
          onClose={() => setReporting(null)}
        />
      ) : null}
    </section>
  );
}

/**
 * One review, as the app's ReviewItem: a 30 px photo, the name (14/20 semibold primary800), the stars and the report
 * flag in fixed columns on the right (the flag's place is kept when there is none), the date in 10/14 semibold primary400, the text in 12/20.
 */
function ReviewItem({ review, onReport }: { review: RatingReview; onReport?: () => void }) {
  const hidden = Boolean(review.user?.hideProfile);
  const name = review.user?.name?.trim() || 'Anonymous';
  const message = review.ratingMessage?.trim();
  return (
    <li className="flex gap-3 border-b border-dashed border-app-primary-800 p-2 font-app last:border-b-0">
      <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-app-neutral-300 text-[13px] font-bold text-app-neutral-800">
        {hidden ? (
          <Lock className="h-4 w-4 text-app-primary-800" aria-hidden />
        ) : review.user?.profilePicture ? (
          // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
          <img src={review.user.profilePicture} alt="" className="h-full w-full object-cover" />
        ) : (
          name.charAt(0).toUpperCase()
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 flex-1 items-center gap-1">
            <span className="min-w-0 truncate text-[14px] font-semibold leading-5 text-app-primary-800">
              {name}
            </span>
            {hidden ? (
              <span className="shrink-0 rounded-full border border-app-primary-400 bg-app-secondary px-2 py-0.5 text-[10px] font-semibold leading-3 text-app-primary-800">
                Private
              </span>
            ) : null}
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <RatingStars
              rating={review.overallRating}
              size={14}
              fullClassName="text-app-primary-400"
              emptyClassName="text-app-primary-400"
            />
            <span className="flex h-6 w-6 shrink-0 items-center justify-center">
              {onReport ? (
                <button
                  type="button"
                  onClick={onReport}
                  aria-label="Report review"
                  title="Report review"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-app-primary-400 hover:text-app-primary-800"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden />
                </button>
              ) : null}
            </span>
          </span>
        </div>
        <p className="text-[10px] font-semibold leading-[14px] text-app-primary-400">
          {reviewDate(review)}
        </p>
        <p
          className={
            message
              ? 'whitespace-pre-line break-words text-[12px] leading-5 text-[#1C1C1C]'
              : 'text-[12px] italic leading-5 text-app-neutral-500'
          }
        >
          {message || 'No written review'}
        </p>
      </div>
    </li>
  );
}

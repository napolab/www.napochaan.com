// The one announcement that carries the "request a DJ / VJ gig" DM button. The CMS body
// is untouched; the template adds the CTA above it when the slug matches.
export const BOOKING_NEWS_SLUG = 'dj-vj-booking';
export const BOOKING_DM_URL = 'https://x.com/messages/compose?recipient_id=1060006096469803008';
export const BOOKING_NEWS_PATH = `/news/${BOOKING_NEWS_SLUG}`;

export const isBookingNews = (slug: string): boolean => slug === BOOKING_NEWS_SLUG;

// The contact form with the booking topic pre-selected: the non-X route to the same request.
export const BOOKING_FORM_PATH = '/contact?topic=booking';

import { describe, expect, it } from 'vitest';

import { BOOKING_DM_URL, BOOKING_FORM_PATH, BOOKING_NEWS_PATH, isBookingNews } from './booking';

describe('booking', () => {
  it('matches only the booking announcement', () => {
    expect(isBookingNews('dj-vj-booking')).toBe(true);
    expect(isBookingNews('other')).toBe(false);
  });

  it('points at the X DM compose screen and the booking page path', () => {
    expect(BOOKING_DM_URL).toBe('https://x.com/messages/compose?recipient_id=1060006096469803008');
    expect(BOOKING_NEWS_PATH).toBe('/news/dj-vj-booking');
    expect(BOOKING_FORM_PATH).toBe('/contact?topic=booking');
  });
});

'use client';
import * as React from 'react';
import { DEFAULT_TIME_ZONE, showTime, type TimeStyle } from '../lib/format';

export type VenueCard = { name: string; address: string };
const Zone = React.createContext(DEFAULT_TIME_ZONE);
const Card = React.createContext<VenueCard | null>(null);

/** The storefront layout reads the venue's time zone and card once and hands them to every client component. */
export function VenueTimeProvider({ timeZone, venue, children }: { timeZone: string; venue?: VenueCard | null; children: React.ReactNode }) {
  return <Zone.Provider value={timeZone}><Card.Provider value={venue || null}>{children}</Card.Provider></Zone.Provider>;
}

/** showTime bound to the venue's time zone. */
export function useShowTime() {
  const timeZone = React.useContext(Zone);
  return React.useCallback((iso: string, style: TimeStyle = 'full') => showTime(iso, style, timeZone), [timeZone]);
}

/** The venue's name and address, for calendar entries and directions. */
export function useVenue() { return React.useContext(Card); }

/**
 * @typedef {'TOURIST' | 'TOUR_GUIDE' | 'SUPER_ADMIN'} UserRole
 * @typedef {'BOOKED' | 'GUIDE_ASSIGNED' | 'NEEDS_REASSIGNMENT' | 'PENDING_PICKUP' | 'PICKED_UP' | 'DROPPED_OFF_AT_HOTEL' | 'TOUR_STARTED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED'} BookingStatus
 * @typedef {{ id: string, name: string, location?: string, price_per_night?: number, available_rooms?: number }} Hotel
 * @typedef {{ id: string, name: string, languages?: string[] | string, price_per_tour?: number, rating?: number }} TourGuide
 * @typedef {{ id: string, name: string, description?: string, entrance_fee?: number }} Attraction
 */

export function normalizeRole(user) {
  return String(user?.role || user?.authorities?.[0] || '').toUpperCase().replace(/^ROLE_/, '');
}

export function isUserRole(role) {
  return ['TOURIST', 'TOUR_GUIDE', 'SUPER_ADMIN'].includes(role);
}

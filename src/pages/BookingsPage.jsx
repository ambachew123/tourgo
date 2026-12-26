import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api, DEMO_MODE, listFrom } from '../services/api';
import { demoGuides, displayName, money } from '../data/demo';
import { Notice, EmptyState, PageHeading, Spinner, SubmitButton } from '../components/UI';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/auth/AuthContext';
import { useDemoData } from '../context/DemoDataContext';

const statusLabel = (value) => String(value || 'BOOKED').toUpperCase() === 'PENDING_PICKUP'
  ? 'Paid / Pending Pickup'
  : String(value || 'BOOKED').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function BookingsPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { bookings: demoBookings, guides: demoGuideList, updateBooking } = useDemoData();
  const [bookings, setBookings] = useState([]);
  const [guides, setGuides] = useState(demoGuides);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');
  const [guideChoice, setGuideChoice] = useState({});
  const location = useLocation();

  const load = useCallback(async () => {
    setError('');
    try {
      if (DEMO_MODE) {
        setBookings(demoBookings.filter((booking) => !booking.tourist_id || booking.tourist_id === user?.id));
        setGuides(demoGuideList);
        return;
      }
      const [bookingsData, guideData] = await Promise.all([api.get('/api/bookings/my'), api.get('/api/guides').catch(() => null)]);
      setBookings(listFrom(bookingsData, 'bookings'));
      if (guideData) setGuides(listFrom(guideData, 'guides'));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [demoBookings, demoGuideList, user?.id]);
  useEffect(() => { load(); }, [load]);

  const changeGuide = async (booking) => {
    const replacement = guideChoice[booking.id];
    if (!replacement) { setError(t('Choose a replacement guide first.')); return; }
    setError('');
    setBusyId(booking.id);
    try {
      if (DEMO_MODE) {
        const nextGuide = demoGuideList.find((item) => item.id === replacement);
        if (!nextGuide) throw new Error('The selected guide is no longer available.');
        updateBooking(booking.id, { guide: nextGuide, guide_id: nextGuide.id, assignment_status: 'ACCEPTED' });
        setMessage(t('Your guide has been changed. Your hotel booking stays in place.'));
        return;
      }
      await api.patch(`/api/bookings/${booking.id}/change-guide`, { guide_id: replacement });
      setMessage(t('Your change request has been sent. Your hotel booking stays in place.'));
      await load();
    } catch (requestError) { setError(requestError.message); }
    finally { setBusyId(''); }
  };

  return <main className="inner-page"><div className="content-shell dashboard-shell">
    <PageHeading eyebrow="YOUR JOURNEY, ALL IN ONE PLACE" title="My bookings." text="Your Gondar plans, from check-in to your next great story." action={<a className="button button-primary" href="/booking">{t('Plan another trip')} ↗</a>} />
    <Notice kind="success">{location.state?.message || message}</Notice><Notice>{error}</Notice>
    {loading ? <Spinner label="Loading your bookings..." /> : bookings.length === 0
      ? <EmptyState title="Your next story starts here." text="There’s nothing booked just yet. Find a stay and build a Gondar trip that feels like you." action={<a className="button button-primary" href="/booking">{t('Plan your first trip')} ↗</a>} />
      : <div className="booking-cards">{bookings.map((booking) => {
        const hotel = booking.hotel || {};
        const guide = booking.guide || {};
        const status = booking.booking_status || 'BOOKED';
        const needsNewGuide = booking.assignment_status === 'REJECTED' || status === 'NEEDS_REASSIGNMENT';
        const attractions = booking.attractions || booking.selected_attractions || [];
        return <article className="booking-card" key={booking.id}>
          <div className="booking-card-top"><div><span className="eyebrow">{t('Booking')} · {String(booking.id || '').slice(-8).toUpperCase()}</span><h2>{displayName(hotel)}</h2><p>{t(hotel.location || hotel.address || 'Gondar, Ethiopia')}</p></div><span className={`status-pill status-${String(status).toLowerCase()}`}>{t(statusLabel(status))}</span></div>
          <div className="booking-details"><div><small>{t('YOUR DATES')}</small><strong>{booking.check_in || booking.checkIn || '—'} → {booking.check_out || booking.checkOut || '—'}</strong></div><div><small>{t('YOUR GUIDE')}</small><strong>{displayName(guide)}</strong></div><div><small>{t('PICKUP')}</small><strong>{booking.pickup_location || booking.pickupLocation || '—'} · {booking.pickup_time || booking.pickupTime || ''}</strong></div></div>
          <div className="booking-details"><div><small>{t('ARRIVAL')}</small><strong>{booking.arrival_date || '—'} · {booking.arrival_time || '—'}</strong><span>{booking.transport_number || t('Transport details not provided')}</span></div><div><small>{t('GUESTS')}</small><strong>{booking.guests || 1}</strong><span>{guide.phone || guide.email || t('Guide contact pending')}</span></div><div><small>{t('ASSIGNED HOTEL')}</small><strong>{displayName(hotel)}</strong><span>{booking.room_type || t('Room preference not recorded')}</span></div></div>
          <div className="booking-tags"><span>{t('Hotel payment')} · <strong>{t('PAY AT HOTEL')}</strong></span><span>{t('Tour payment')} · <strong>{t(statusLabel(booking.tour_payment_status || 'PENDING'))}</strong></span><span>{t('Guide assignment')} · <strong>{t(statusLabel(booking.assignment_status || 'PENDING'))}</strong></span><span>{t('Guide arrival confirmation')} · <strong>{t(booking.arrival_confirmed_at ? 'Confirmed' : 'Awaiting guide confirmation')}</strong></span></div>
          {attractions.length > 0 && <div className="booking-attractions"><small>{t('YOUR ITINERARY')}</small><p>{attractions.map((item) => t(item.name || item)).join(' · ')}</p></div>}
          {booking.payment_receipt && <div className="receipt-panel"><div><small>{t('TOUR PAYMENT RECEIPT')}</small><strong>{booking.payment_receipt.reference}</strong><span>{booking.payment_receipt.method} · {booking.payment_receipt.paid_at ? new Date(booking.payment_receipt.paid_at).toLocaleString() : ''}</span></div><strong>{money(booking.payment_receipt.amount)}</strong><span className="status-pill status-completed">{t('Paid')}</span></div>}
          {needsNewGuide && <div className="reassignment-panel"><div><strong>{t('Your guide can’t make it')}</strong><p>{t(booking.rejection_reason || booking.assignment_reason || 'Choose another local guide. Your hotel booking is not affected.')}</p></div><div className="reassignment-controls"><select aria-label={t('Replacement guide')} value={guideChoice[booking.id] || ''} onChange={(event) => setGuideChoice({ ...guideChoice, [booking.id]: event.target.value })}><option value="">{t('Choose a replacement')}</option>{guides.filter((item) => item.id !== guide.id).map((item) => <option key={item.id} value={item.id}>{displayName(item)} · {money(item.price_per_tour ?? item.pricePerTour ?? item.price_per_day ?? item.pricePerDay)}/{t('tour')}</option>)}</select><SubmitButton busy={busyId === booking.id} onClick={() => changeGuide(booking)}>{t('Change guide')}</SubmitButton></div></div>}
        </article>;
      })}</div>}
  </div></main>;
}

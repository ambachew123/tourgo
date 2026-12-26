import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api, DEMO_MODE, listFrom } from '../services/api';
import { demoGuides, displayName, money, readDemoList } from '../data/demo';
import { Notice, EmptyState, PageHeading, Spinner, SubmitButton } from '../components/UI';
import { useLanguage } from '../context/LanguageContext';

const statusLabel = (value) => String(value || 'BOOKED').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function BookingsPage() {
  const { t } = useLanguage();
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
        const stored = JSON.parse(localStorage.getItem('tourgo_demo_bookings') || '[]');
        if (!Array.isArray(stored)) throw new Error('Saved demo bookings are invalid. Clear this browser’s TOURGO demo data and try again.');
        setBookings(stored);
        setGuides(readDemoList('guides', demoGuides));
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
  }, []);
  useEffect(() => { load(); }, [load]);

  const changeGuide = async (booking) => {
    const replacement = guideChoice[booking.id];
    if (!replacement) {     setError(t('Choose a replacement guide first.')); return; }
    setError('');
    setBusyId(booking.id);
    try {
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
          <div className="booking-tags"><span>{t('Hotel payment')} · <strong>{t('PAY AT HOTEL')}</strong></span><span>{t('Tour payment')} · <strong>{t(statusLabel(booking.tour_payment_status || 'PENDING'))}</strong></span><span>{t('Guide assignment')} · <strong>{t(statusLabel(booking.assignment_status || 'PENDING'))}</strong></span></div>
          {attractions.length > 0 && <div className="booking-attractions"><small>{t('YOUR ITINERARY')}</small><p>{attractions.map((item) => t(item.name || item)).join(' · ')}</p></div>}
          {needsNewGuide && <div className="reassignment-panel"><div><strong>{t('Your guide can’t make it')}</strong><p>{t(booking.rejection_reason || booking.assignment_reason || 'Choose another local guide. Your hotel booking is not affected.')}</p></div><div className="reassignment-controls"><select aria-label={t('Replacement guide')} value={guideChoice[booking.id] || ''} onChange={(event) => setGuideChoice({ ...guideChoice, [booking.id]: event.target.value })}><option value="">{t('Choose a replacement')}</option>{guides.filter((item) => item.id !== guide.id).map((item) => <option key={item.id} value={item.id}>{displayName(item)} · {money(item.price_per_tour ?? item.pricePerTour ?? item.price_per_day ?? item.pricePerDay)}/{t('tour')}</option>)}</select><SubmitButton busy={busyId === booking.id} onClick={() => changeGuide(booking)}>{t('Change guide')}</SubmitButton></div></div>}
        </article>;
      })}</div>}
  </div></main>;
}

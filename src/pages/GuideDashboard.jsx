import { useCallback, useEffect, useState } from 'react';
import { api, DEMO_MODE, listFrom } from '../services/api';
import { displayName } from '../data/demo';
import { EmptyState, Notice, PageHeading, Spinner, SubmitButton } from '../components/UI';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/auth/AuthContext';
import { useDemoData } from '../context/DemoDataContext';

const GUIDE_PORTAL_COMING_SOON = false;

function currentStatus(assignment) {
  return String(assignment.booking_status || assignment.status || 'BOOKED').toUpperCase();
}

function readableStatus(status) {
  return status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function GuideDashboardWorkflow() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { bookings: demoBookings, updateBooking } = useDemoData();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [rejectId, setRejectId] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      if (DEMO_MODE) {
        setAssignments(demoBookings.filter((booking) => booking.guide_id === user?.id || booking.guide?.id === user?.id));
        return;
      }
      const data = await api.get('/api/guide/assignments');
      setAssignments(listFrom(data, 'assignments'));
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, [demoBookings, user?.id]);
  useEffect(() => { load(); }, [load]);

  const respond = async (assignment, response) => {
    if (response === 'REJECTED' && !reason.trim()) { setError(t('Please add a reason before declining this trip.')); return; }
    setBusyId(assignment.id);
    setError('');
    try {
      if (DEMO_MODE) {
        updateBooking(assignment.id, { assignment_status: response, booking_status: response === 'REJECTED' ? 'NEEDS_REASSIGNMENT' : 'PENDING_PICKUP' });
        setMessage(t(response === 'ACCEPTED' ? 'Assignment accepted. Have a wonderful trip!' : 'The trip was declined and the team has been notified.'));
        setRejectId('');
        setReason('');
        return;
      }
      await api.patch(`/api/guide/assignments/${assignment.id}/respond`, {
        response,
        ...(response === 'REJECTED' ? { reason: reason.trim() } : {}),
      });
      setMessage(t(response === 'ACCEPTED' ? 'Assignment accepted. Have a wonderful trip!' : 'The trip was declined and the team has been notified.'));
      setRejectId('');
      setReason('');
      await load();
    } catch (requestError) { setError(requestError.message); }
    finally { setBusyId(''); }
  };

  const progress = async (assignment, status) => {
    setBusyId(assignment.id);
    setError('');
    try {
      if (DEMO_MODE) {
        updateBooking(assignment.id, { booking_status: status });
        setMessage(t('Trip progress updated.'));
        return;
      }
      await api.patch(`/api/guide/assignments/${assignment.id}/status`, { status });
      setMessage(t('Trip progress updated.'));
      await load();
    } catch (requestError) { setError(requestError.message); }
    finally { setBusyId(''); }
  };

  const confirmArrival = async (assignment) => {
    const arrivalTime = assignment.arrival_time || assignment.pickup_time || assignment.pickupTime;
    if (!assignment.arrival_date || !arrivalTime) {
      setError(t('This booking is missing an arrival date or time.'));
      return;
    }
    setBusyId(assignment.id);
    setError('');
    try {
      if (DEMO_MODE) {
        updateBooking(assignment.id, {
          arrival_confirmed_at: new Date().toISOString(),
          arrival_confirmed_by: user?.id,
        });
        setMessage(t('Arrival time confirmed.'));
        return;
      }
      await api.patch(`/api/guide/assignments/${assignment.id}/confirm-arrival`, { confirmed: true });
      setMessage(t('Arrival time confirmed.'));
      await load();
    } catch (requestError) { setError(requestError.message); }
    finally { setBusyId(''); }
  };

  return <main className="inner-page"><div className="content-shell dashboard-shell">
    <PageHeading eyebrow="YOUR DAY, YOUR WAY" title="Guide dashboard." text="Your upcoming trips, pickup details, and next steps." />
    <Notice kind="success">{message}</Notice><Notice>{error}</Notice>
    {loading ? <Spinner label="Loading your assignments..." /> : assignments.length === 0
      ? <EmptyState title="All caught up." text="New trip requests will show up here as soon as they come in." />
      : <div className="assignment-list">{assignments.map((assignment) => {
        const status = currentStatus(assignment);
        const accepted = ['GUIDE_ASSIGNED', 'PENDING_PICKUP', 'PICKED_UP', 'DROPPED_OFF_AT_HOTEL', 'TOUR_STARTED', 'CHECKED_IN'].includes(status) || assignment.assignment_status === 'ACCEPTED';
        const tourist = assignment.tourist || assignment.customer || {};
        const hotel = assignment.hotel || {};
        const places = assignment.attractions || assignment.selected_attractions || [];
        const arrivalDate = assignment.arrival_date || assignment.check_in || '';
        const arrivalTime = assignment.arrival_time || assignment.pickup_time || assignment.pickupTime || '';
        const nextStatus = status === 'GUIDE_ASSIGNED' || status === 'BOOKED' || status === 'PENDING_PICKUP' ? 'PICKED_UP' : status === 'PICKED_UP' ? 'DROPPED_OFF_AT_HOTEL' : status === 'DROPPED_OFF_AT_HOTEL' || status === 'CHECKED_IN' ? 'TOUR_STARTED' : status === 'TOUR_STARTED' ? 'COMPLETED' : null;
        const pastTrip = status === 'COMPLETED' || status === 'CANCELLED' || status === 'REJECTED';
        return <article className="assignment-card" key={assignment.id}>
          <div className="assignment-top"><div><span className="eyebrow">{pastTrip ? t('PAST TRIP') : t('UPCOMING TRIP')} · {String(assignment.id || '').slice(-8).toUpperCase()}</span><h2>{tourist.name || assignment.tourist_name || t('Your TOURGO guest')}</h2></div><span className={`status-pill status-${status.toLowerCase()}`}>{t(readableStatus(status))}</span></div>
          <div className="assignment-info-grid"><div><small>{t('PICKUP')}</small><strong>{assignment.pickup_location || assignment.pickupLocation || t('Location not provided')}</strong><span>{arrivalDate || '—'} · {arrivalTime || t('Time not set')}</span><span>{assignment.transport_number || t('Transport details not provided')}</span><span>{assignment.arrival_confirmed_at ? `${t('Arrival time confirmed')} · ${new Date(assignment.arrival_confirmed_at).toLocaleString()}` : t('Awaiting guide confirmation')}</span></div><div><small>{t('ASSIGNED HOTEL')}</small><strong>{displayName(hotel)}</strong><span>{assignment.room_type || ''} · {assignment.check_in || assignment.checkIn || ''}</span></div><div><small>{t('GUEST CONTACT')}</small><strong>{tourist.name || assignment.tourist_name || t('Guest')}</strong><span>{tourist.phone || tourist.email || t('Contact in booking details')}</span></div></div>
          {places.length > 0 && <div className="assignment-places"><small>{t('PLACES TO VISIT')}</small><div>{places.map((place) => <span key={place.id || place.name}>{place.name || place}</span>)}</div></div>}
          <div className="assignment-actions">
            {accepted && !pastTrip && arrivalDate && arrivalTime && <SubmitButton busy={busyId === assignment.id} disabled={Boolean(assignment.arrival_confirmed_at) || busyId === assignment.id} className="button button-outline" onClick={() => confirmArrival(assignment)}>{t(assignment.arrival_confirmed_at ? 'Arrival time confirmed' : 'Confirm arrival time')} <span>✓</span></SubmitButton>}
            {!accepted && !['REJECTED', 'CANCELLED', 'COMPLETED'].includes(status) && <><SubmitButton busy={busyId === assignment.id} className="button button-primary" onClick={() => respond(assignment, 'ACCEPTED')}>{t('Accept trip')} <span>✓</span></SubmitButton>{rejectId === assignment.id ? <div className="reject-inline"><input value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t('Why can’t you take this trip?')} aria-label={t('Reason for rejecting assignment')} /><button className="button button-outline" type="button" onClick={() => respond(assignment, 'REJECTED')} disabled={busyId === assignment.id}>{t('Confirm decline')}</button><button className="icon-button" type="button" aria-label={t('Cancel decline')} onClick={() => setRejectId('')}>×</button></div> : <button className="button button-outline" onClick={() => { setRejectId(assignment.id); setError(''); }}>{t('Decline')}</button>}</>}
            {accepted && nextStatus && <SubmitButton busy={busyId === assignment.id} className="button button-primary" onClick={() => progress(assignment, nextStatus)}>{t(nextStatus === 'PICKED_UP' ? 'Mark as Picked Up' : nextStatus === 'DROPPED_OFF_AT_HOTEL' ? 'Dropped Off at Hotel' : nextStatus === 'TOUR_STARTED' ? 'Tour Started' : 'Tour Completed')} <span>→</span></SubmitButton>}
            {status === 'COMPLETED' && <span className="completed-note">{t('Trip completed · thank you for guiding locally ✳')}</span>}
          </div>
        </article>;
      })}</div>}
  </div></main>;
}

function GuidePortalComingSoon() {
  const { t } = useLanguage();
  return <main className="inner-page"><div className="content-shell dashboard-shell">
    <PageHeading eyebrow="YOUR DAY, YOUR WAY" title="Coming soon." text="The TOURGO guide portal is being prepared. Check back soon for your assignments and pickup details." />
    <section className="coming-soon-card"><span className="coming-soon-icon">✳</span><div><span className="eyebrow">{t('TOURGO · LOCAL GUIDE PORTAL')}</span><h2>{t('Your next chapter is on its way.')}</h2><p>{t('We’re getting the guide experience ready. Thanks for being part of the TOURGO community.')}</p></div></section>
  </div></main>;
}

export default function GuideDashboard() {
  return GUIDE_PORTAL_COMING_SOON ? <GuidePortalComingSoon /> : <GuideDashboardWorkflow />;
}

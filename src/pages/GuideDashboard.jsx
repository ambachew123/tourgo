import { useCallback, useEffect, useState } from 'react';
import { api, DEMO_MODE, listFrom } from '../services/api';
import { displayName } from '../data/demo';
import { EmptyState, Notice, PageHeading, Spinner, SubmitButton } from '../components/UI';
import { useLanguage } from '../context/LanguageContext';

function currentStatus(assignment) {
  return String(assignment.booking_status || assignment.status || 'BOOKED').toUpperCase();
}

function readableStatus(status) {
  return status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function GuideDashboard() {
  const { t } = useLanguage();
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
        setAssignments([]);
        return;
      }
      const data = await api.get('/api/guide/assignments');
      setAssignments(listFrom(data, 'assignments'));
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const respond = async (assignment, response) => {
    if (response === 'REJECTED' && !reason.trim()) { setError(t('Please add a reason before declining this trip.')); return; }
    setBusyId(assignment.id);
    setError('');
    try {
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
      await api.patch(`/api/guide/assignments/${assignment.id}/status`, { status });
      setMessage(t('Trip progress updated.'));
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
        const accepted = ['GUIDE_ASSIGNED', 'PICKED_UP', 'CHECKED_IN'].includes(status) || assignment.assignment_status === 'ACCEPTED';
        const tourist = assignment.tourist || assignment.customer || {};
        const hotel = assignment.hotel || {};
        const places = assignment.attractions || assignment.selected_attractions || [];
        const nextStatus = status === 'GUIDE_ASSIGNED' || status === 'BOOKED' ? 'PICKED_UP' : status === 'PICKED_UP' ? 'CHECKED_IN' : status === 'CHECKED_IN' ? 'COMPLETED' : null;
        return <article className="assignment-card" key={assignment.id}>
          <div className="assignment-top"><div><span className="eyebrow">{t('TRIP')} · {String(assignment.id || '').slice(-8).toUpperCase()}</span><h2>{tourist.name || assignment.tourist_name || t('Your TOURGO guest')}</h2></div><span className={`status-pill status-${status.toLowerCase()}`}>{t(readableStatus(status))}</span></div>
          <div className="assignment-info-grid"><div><small>{t('PICKUP')}</small><strong>{assignment.pickup_location || assignment.pickupLocation || t('Location not provided')}</strong><span>{assignment.pickup_time || assignment.pickupTime || t('Time not set')}</span></div><div><small>{t('HOTEL')}</small><strong>{displayName(hotel)}</strong><span>{assignment.check_in || assignment.checkIn || ''}</span></div><div><small>{t('GUEST CONTACT')}</small><strong>{tourist.phone || tourist.email || t('Contact in booking details')}</strong></div></div>
          {places.length > 0 && <div className="assignment-places"><small>{t('PLACES TO VISIT')}</small><div>{places.map((place) => <span key={place.id || place.name}>{place.name || place}</span>)}</div></div>}
          <div className="assignment-actions">
            {!accepted && !['REJECTED', 'CANCELLED', 'COMPLETED'].includes(status) && <><SubmitButton busy={busyId === assignment.id} className="button button-primary" onClick={() => respond(assignment, 'ACCEPTED')}>{t('Accept trip')} <span>✓</span></SubmitButton>{rejectId === assignment.id ? <div className="reject-inline"><input value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t('Why can’t you take this trip?')} aria-label={t('Reason for rejecting assignment')} /><button className="button button-outline" type="button" onClick={() => respond(assignment, 'REJECTED')} disabled={busyId === assignment.id}>{t('Confirm decline')}</button><button className="icon-button" type="button" aria-label={t('Cancel decline')} onClick={() => setRejectId('')}>×</button></div> : <button className="button button-outline" onClick={() => { setRejectId(assignment.id); setError(''); }}>{t('Decline')}</button>}</>}
            {accepted && nextStatus && <SubmitButton busy={busyId === assignment.id} className="button button-primary" onClick={() => progress(assignment, nextStatus)}>{t(nextStatus === 'PICKED_UP' ? 'Mark picked up' : nextStatus === 'CHECKED_IN' ? 'Mark dropped at hotel' : 'Complete trip')} <span>→</span></SubmitButton>}
            {status === 'COMPLETED' && <span className="completed-note">{t('Trip completed · thank you for guiding locally ✳')}</span>}
          </div>
        </article>;
      })}</div>}
  </div></main>;
}

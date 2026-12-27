import { useState } from 'react';
import { displayName, money } from '../data/demo';
import { useDemoData } from '../context/DemoDataContext';
import { EmptyState, Notice, PageHeading } from '../components/UI';
import { api, DEMO_MODE } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const blankGuide = { name: '', phone: '', languages: '', specialty: '', email: '', price_per_tour: '', availability: 'Available daily' };
const blankHotel = { name: '', location: '', price_per_night: '', available_rooms: '', rating: '4.5', room_types: 'Standard double, Twin room', amenities: 'Wi-Fi, Restaurant', image: '' };
const blankAttraction = { name: '', description: '', entrance_fee: '', image: '' };
const tabs = ['overview', 'guides', 'catalog', 'bookings', 'sms'];

function uniqueUsername(name, guides) {
  const base = name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || 'guide';
  let username = base;
  let suffix = 1;
  while (guides.some((guide) => guide.username?.toLowerCase() === username.toLowerCase())) {
    username = `${base}${suffix}`;
    suffix += 1;
  }
  return username;
}

function temporaryPassword(guides) {
  let password;
  do {
    password = `TourGo-${Math.random().toString(36).slice(2, 8)}!`;
  } while (guides.some((guide) => guide.password === password));
  return password;
}

function statusText(value) {
  return String(value || 'BOOKED').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function AdminDashboard() {
  const { t } = useLanguage();
  const {
    guides, hotels, attractions, bookings, smsLogs, tourists, error: storeError,
    upsertCatalogItem, deleteCatalogItem, updateBooking, addSmsLog,
  } = useDemoData();
  const [tab, setTab] = useState('overview');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [guideForm, setGuideForm] = useState(blankGuide);
  const [hotelForm, setHotelForm] = useState(blankHotel);
  const [attractionForm, setAttractionForm] = useState(blankAttraction);
  const [editingCatalog, setEditingCatalog] = useState(null);
  const [createdGuide, setCreatedGuide] = useState(null);
  const [showSmsPreview, setShowSmsPreview] = useState(false);
  const [assignmentChoice, setAssignmentChoice] = useState({});
  const [statusFilter, setStatusFilter] = useState('ALL');

  const touristCount = tourists.length || new Set(bookings.map((booking) => booking.tourist_id || booking.tourist?.id || booking.tourist?.email || booking.tourist?.name).filter(Boolean)).size;
  const activeBookings = bookings.filter((booking) => !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(String(booking.booking_status || '').toUpperCase())).length;
  const revenue = bookings.reduce((sum, booking) => sum + (String(booking.tour_payment_status).toUpperCase() === 'PAID' ? Number(booking.tour_total || booking.payment_receipt?.amount || 0) : 0), 0);
  const filteredBookings = statusFilter === 'ALL' ? bookings : bookings.filter((booking) => String(booking.booking_status || 'BOOKED').toUpperCase() === statusFilter);

  const clearNotice = () => { setError(''); setMessage(''); };

  const createGuide = async (event) => {
    event.preventDefault();
    clearNotice();
    if (!guideForm.name.trim() || !guideForm.phone.trim() || !guideForm.languages.trim() || !guideForm.specialty.trim() || Number(guideForm.price_per_tour) <= 0) {
      setError('Add a name, phone, languages, specialty, and a valid tour fee.');
      return;
    }
    try {
      if (!DEMO_MODE) {
        const response = await api.post('/api/auth/admin/guides', {
          name: guideForm.name.trim(),
          phone: guideForm.phone.trim(),
          ...(guideForm.email.trim() ? { email: guideForm.email.trim() } : {}),
        });
        const guide = response?.user;
        const username = response?.credentials?.username;
        const password = response?.credentials?.password;
        if (!guide || !username || !password) {
          throw new Error('The server did not return the guide login credentials.');
        }
        const sms = `Welcome to TOURGO, ${guide.name || guide.full_name}. Your guide portal login: Username: ${username} | Password: ${password}`;
        setCreatedGuide({ ...guide, name: guide.name || guide.full_name, username, password, sms });
        setShowSmsPreview(true);
        setGuideForm(blankGuide);
        setMessage('Guide account created. Copy and share the one-time credentials securely.');
        return;
      }

      const username = uniqueUsername(guideForm.name.trim(), guides);
      const password = temporaryPassword(guides);
      const guide = upsertCatalogItem('guides', {
        ...guideForm,
        name: guideForm.name.trim(),
        username,
        password,
        languages: guideForm.languages.split(',').map((language) => language.trim()).filter(Boolean),
        price_per_tour: Number(guideForm.price_per_tour),
        rating: 5,
        reviews: 0,
        verified: true,
        image: '',
      });
      const sms = `Welcome to TOURGO, ${guide.name}. Your guide portal login: Username: ${username} | Password: ${password}`;
      addSmsLog({ guide_id: guide.id, guide_name: guide.name, phone: guide.phone, username, password, message: sms, status: 'SIMULATED_SENT' });
      setCreatedGuide({ ...guide, password, sms });
      setShowSmsPreview(true);
      setGuideForm(blankGuide);
      setMessage(`Guide account created and simulated SMS saved for ${guide.phone}.`);
    } catch (saveError) {
      setError(saveError.message);
    }
  };

  const saveCatalogItem = (event, kind) => {
    event.preventDefault();
    clearNotice();
    const isHotel = kind === 'hotels';
    const form = isHotel ? hotelForm : attractionForm;
    const invalid = isHotel
      ? !form.name.trim() || !form.location.trim() || Number(form.price_per_night) <= 0 || Number(form.available_rooms) < 0
      : !form.name.trim() || !form.description.trim() || Number(form.entrance_fee) < 0;
    if (invalid) {
      setError('Complete the required fields with valid prices.');
      return;
    }
    try {
      const item = isHotel
        ? {
          ...form,
          name: form.name.trim(),
          location: form.location.trim(),
          price_per_night: Number(form.price_per_night),
          available_rooms: Number(form.available_rooms),
          rating: Number(form.rating) || 4.5,
          room_types: form.room_types.split(',').map((value) => value.trim()).filter(Boolean),
          amenities: form.amenities.split(',').map((value) => value.trim()).filter(Boolean),
        }
        : { ...form, name: form.name.trim(), description: form.description.trim(), entrance_fee: Number(form.entrance_fee) };
      upsertCatalogItem(kind, { ...item, ...(editingCatalog?.collection === kind ? { id: editingCatalog.id } : {}) });
      setMessage(`${isHotel ? 'Hotel' : 'Attraction'} ${editingCatalog ? 'updated' : 'added'} to the catalog.`);
      setEditingCatalog(null);
      if (isHotel) setHotelForm(blankHotel); else setAttractionForm(blankAttraction);
    } catch (saveError) {
      setError(saveError.message);
    }
  };

  const editCatalogItem = (collection, item) => {
    clearNotice();
    setEditingCatalog({ collection, id: item.id });
    if (collection === 'hotels') setHotelForm({
      ...blankHotel,
      ...item,
      room_types: (item.room_types || item.rooms || []).map((room) => typeof room === 'string' ? room : room.name || room.type).join(', '),
      amenities: (item.amenities || []).join(', '),
    });
    if (collection === 'attractions') setAttractionForm({ ...blankAttraction, ...item });
    if (collection === 'guides') setGuideForm({
      ...blankGuide,
      ...item,
      languages: Array.isArray(item.languages) ? item.languages.join(', ') : item.languages || '',
    });
    setTab(collection === 'guides' ? 'guides' : 'catalog');
  };

  const removeCatalogItem = (collection, item) => {
    clearNotice();
    if (!window.confirm(`Delete ${displayName(item)} from the catalog?`)) return;
    try {
      deleteCatalogItem(collection, item.id);
      setMessage(`${displayName(item)} removed.`);
    } catch (deleteError) {
      setError(deleteError.message);
    }
  };

  const saveGuideEdit = (event) => {
    event.preventDefault();
    if (!editingCatalog || editingCatalog.collection !== 'guides') return;
    if (!guideForm.name.trim() || !guideForm.phone.trim() || !guideForm.languages.trim() || !guideForm.specialty.trim() || Number(guideForm.price_per_tour) <= 0) {
      setError('Complete the required guide fields with a valid tour fee.');
      return;
    }
    try {
      const previous = guides.find((guide) => guide.id === editingCatalog.id);
      upsertCatalogItem('guides', {
        ...previous,
        ...guideForm,
        id: editingCatalog.id,
        name: guideForm.name.trim(),
        phone: guideForm.phone.trim(),
        languages: guideForm.languages.split(',').map((language) => language.trim()).filter(Boolean),
        price_per_tour: Number(guideForm.price_per_tour),
      });
      setEditingCatalog(null);
      setGuideForm(blankGuide);
      setMessage('Guide details updated.');
      setError('');
    } catch (saveError) {
      setError(saveError.message);
    }
  };

  const assignGuide = (booking) => {
    const guide = guides.find((item) => item.id === assignmentChoice[booking.id]);
    if (!guide) { setError('Choose a replacement guide first.'); return; }
    try {
      updateBooking(booking.id, {
        guide,
        guide_id: guide.id,
        assignment_status: 'ACCEPTED',
        ...(booking.booking_status === 'NEEDS_REASSIGNMENT' ? { booking_status: 'PENDING_PICKUP' } : {}),
      });
      setMessage(`${guide.name} assigned to booking ${String(booking.id).slice(-8)}.`);
      setError('');
    } catch (saveError) { setError(saveError.message); }
  };

  const verifyPayment = (booking) => {
    try {
      updateBooking(booking.id, (current) => ({
        ...current,
        tour_payment_status: 'PAID',
        payment_verified: true,
        payment_receipt: current.payment_receipt || {
          reference: `ADMIN-${Date.now().toString(36).toUpperCase()}`,
          method: current.payment_method || 'Manual verification',
          amount: Number(current.tour_total || 0),
          paid_at: new Date().toISOString(),
          status: 'PAID',
        },
      }));
      setMessage('Payment marked as verified.');
      setError('');
    } catch (saveError) { setError(saveError.message); }
  };

  return <main className="inner-page"><div className="content-shell dashboard-shell">
    <PageHeading eyebrow="THE PEOPLE BEHIND THE GOOD TRIPS" title="Admin dashboard." text="Bring local talent into the fold and keep trips moving." />
    <div className="admin-tabs" role="tablist">{tabs.map((item) => <button key={item} className={tab === item ? 'active' : ''} onClick={() => { setTab(item); clearNotice(); }}>{t(item === 'sms' ? 'SMS Logs' : item === 'catalog' ? 'Manage catalog' : item === 'bookings' ? 'Manage bookings' : item === 'guides' ? 'Tour guides' : 'Overview')}{item === 'bookings' && <span>{bookings.length}</span>}</button>)}</div>
    {storeError && <Notice>{storeError}</Notice>}
    <Notice kind="success">{message}</Notice><Notice>{error}</Notice>

    {tab === 'overview' && <div className="admin-overview">
      <div className="overview-kpis">
        <article className="kpi-card"><span>{t('Total tourists')}</span><strong>{touristCount}</strong><small>{t('Travelers with saved bookings')}</small></article>
        <article className="kpi-card"><span>{t('Active bookings')}</span><strong>{activeBookings}</strong><small>{t('Trips not yet completed')}</small></article>
        <article className="kpi-card"><span>{t('Total guides')}</span><strong>{guides.length}</strong><small>{t('Local experts in the catalog')}</small></article>
        <article className="kpi-card"><span>{t('Tour revenue')}</span><strong>{money(revenue)}</strong><small>{t('Paid tour totals; hotel charges excluded')}</small></article>
      </div>
      <section className="admin-panel"><div className="panel-heading"><span className="eyebrow">{t('RECENT ACTIVITY')}</span><h2>{t('Latest bookings')}</h2></div>
        {bookings.length ? <div className="admin-booking-list">{bookings.slice(0, 5).map((booking) => <div className="admin-booking-row" key={booking.id}><div><strong>{booking.tourist?.name || booking.tourist_name || t('Traveler')}</strong><small>{displayName(booking.hotel || {})} · {booking.arrival_date || booking.check_in || t('Date not set')}</small></div><span className={`status-pill status-${String(booking.booking_status || '').toLowerCase()}`}>{t(statusText(booking.booking_status))}</span><strong>{money(booking.tour_total || 0)}</strong></div>)}</div> : <EmptyState title="No bookings yet." text="New tourist trips will appear in this overview." />}
      </section>
    </div>}

    {tab === 'guides' && <div className="admin-grid">
      <section className="admin-panel"><div className="panel-heading"><span className="eyebrow">{t('ADD TO YOUR LOCAL NETWORK')}</span><h2>{editingCatalog?.collection === 'guides' ? t('Edit guide') : t('Create a guide account')}</h2><p>{t('New accounts receive unique login credentials by simulated SMS.')}</p></div>
        <form className="admin-form" onSubmit={editingCatalog?.collection === 'guides' ? saveGuideEdit : createGuide}>
          <div className="form-grid">
            <label>{t('Guide name')}<input value={guideForm.name} onChange={(e) => setGuideForm({ ...guideForm, name: e.target.value })} /></label>
            <label>{t('Phone')}<input type="tel" value={guideForm.phone} onChange={(e) => setGuideForm({ ...guideForm, phone: e.target.value })} /></label>
            <label>{t('Languages')} <span className="optional">({t('comma separated')})</span><input value={guideForm.languages} onChange={(e) => setGuideForm({ ...guideForm, languages: e.target.value })} placeholder="Amharic, English" /></label>
            <label>{t('Specialty')}<input value={guideForm.specialty} onChange={(e) => setGuideForm({ ...guideForm, specialty: e.target.value })} placeholder="History and culture" /></label>
            <label>{t('Price per tour')} <span className="optional">(ETB)</span><input type="number" min="1" value={guideForm.price_per_tour} onChange={(e) => setGuideForm({ ...guideForm, price_per_tour: e.target.value })} /></label>
            <label>{t('Availability')}<input value={guideForm.availability} onChange={(e) => setGuideForm({ ...guideForm, availability: e.target.value })} /></label>
          </div>
          <div className="admin-inline-actions"><button className="button button-primary" type="submit">{editingCatalog?.collection === 'guides' ? t('Save guide') : t('Create guide account')} <span>↗</span></button>{editingCatalog?.collection === 'guides' && <button className="button button-outline" type="button" onClick={() => { setEditingCatalog(null); setGuideForm(blankGuide); }}>Cancel</button>}</div>
        </form>
        {createdGuide && <div className="created-credentials"><div><span className="eyebrow">{t(DEMO_MODE ? 'ACCOUNT READY · SIMULATED SMS' : 'ACCOUNT READY · ONE-TIME CREDENTIALS')}</span><strong>{createdGuide.name}</strong><p>{createdGuide.phone}</p></div><div className="credentials-lines"><span>{t('Username')} <strong>{createdGuide.username}</strong></span><span>{t('Password')} <strong>{createdGuide.password}</strong></span></div><button type="button" className="button button-outline" onClick={() => setShowSmsPreview(true)}>{t(DEMO_MODE ? 'View SMS preview' : 'View credentials')}</button></div>}
      </section>
      <section className="admin-panel"><div className="panel-heading"><span className="eyebrow">{t('YOUR LOCAL NETWORK')}</span><h2>{t('Active tour guides')} <span className="count-pill">{guides.length}</span></h2></div>
        {guides.length ? <div className="admin-guide-list">{guides.map((guide) => <div className="admin-guide-row" key={guide.id || guide.email}><span className="admin-guide-avatar">{displayName(guide).charAt(0)}</span><div><strong>{displayName(guide)}</strong><small>{guide.phone || guide.username || guide.email} · {Array.isArray(guide.languages) ? guide.languages.join(', ') : guide.languages}</small><small>{guide.specialty || t('Local expert')} · {guide.availability || t('Availability not set')}</small></div><span>{money(guide.price_per_tour ?? guide.pricePerTour ?? 0)}<small> / {t('tour')}</small></span><button className="icon-button" type="button" aria-label={`Edit ${displayName(guide)}`} onClick={() => editCatalogItem('guides', guide)}>✎</button><button className="icon-button" type="button" aria-label={`Delete ${displayName(guide)}`} onClick={() => removeCatalogItem('guides', guide)}>×</button></div>)}</div> : <p className="muted-copy">{t('No guides in the catalog yet.')}</p>}
      </section>
    </div>}

    {tab === 'catalog' && <div className="catalog-management">
      <div className="admin-grid">
        <section className="admin-panel"><div className="panel-heading"><span className="eyebrow">{t('PLACES TO STAY')}</span><h2>{editingCatalog?.collection === 'hotels' ? t('Edit hotel') : t('Add a hotel')}</h2><p>{t('Hotel charges are paid by travelers at the property.')}</p></div>
          <form className="admin-form" onSubmit={(e) => saveCatalogItem(e, 'hotels')}>
            <label>{t('Hotel name')}<input value={hotelForm.name} onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value })} /></label>
            <label>{t('Location')}<input value={hotelForm.location} onChange={(e) => setHotelForm({ ...hotelForm, location: e.target.value })} /></label>
            <div className="form-grid"><label>{t('Price per night (ETB)')}<input type="number" min="1" value={hotelForm.price_per_night} onChange={(e) => setHotelForm({ ...hotelForm, price_per_night: e.target.value })} /></label><label>{t('Available rooms')}<input type="number" min="0" value={hotelForm.available_rooms} onChange={(e) => setHotelForm({ ...hotelForm, available_rooms: e.target.value })} /></label><label>{t('Rating')}<input type="number" min="0" max="5" step="0.1" value={hotelForm.rating} onChange={(e) => setHotelForm({ ...hotelForm, rating: e.target.value })} /></label></div>
            <label>{t('Room types')} <span className="optional">({t('comma separated')})</span><input value={hotelForm.room_types} onChange={(e) => setHotelForm({ ...hotelForm, room_types: e.target.value })} /></label>
            <label>{t('Amenities')} <span className="optional">({t('comma separated')})</span><input value={hotelForm.amenities} onChange={(e) => setHotelForm({ ...hotelForm, amenities: e.target.value })} /></label>
            <div className="admin-inline-actions"><button className="button button-primary" type="submit">{editingCatalog?.collection === 'hotels' ? t('Save hotel') : t('Add hotel')} <span>↗</span></button>{editingCatalog?.collection === 'hotels' && <button className="button button-outline" type="button" onClick={() => { setEditingCatalog(null); setHotelForm(blankHotel); }}>Cancel</button>}</div>
          </form>
        </section>
        <section className="admin-panel"><div className="panel-heading"><span className="eyebrow">{t('PLACES TO REMEMBER')}</span><h2>{editingCatalog?.collection === 'attractions' ? t('Edit attraction') : t('Add an attraction')}</h2><p>{t('Share the stories and places that make Gondar special.')}</p></div>
          <form className="admin-form" onSubmit={(e) => saveCatalogItem(e, 'attractions')}><label>{t('Attraction name')}<input value={attractionForm.name} onChange={(e) => setAttractionForm({ ...attractionForm, name: e.target.value })} /></label><label>{t('Description')}<textarea rows="3" value={attractionForm.description} onChange={(e) => setAttractionForm({ ...attractionForm, description: e.target.value })} /></label><label>{t('Entrance fee (ETB)')}<input type="number" min="0" value={attractionForm.entrance_fee} onChange={(e) => setAttractionForm({ ...attractionForm, entrance_fee: e.target.value })} /></label><div className="admin-inline-actions"><button className="button button-primary" type="submit">{editingCatalog?.collection === 'attractions' ? t('Save attraction') : t('Add attraction')} <span>↗</span></button>{editingCatalog?.collection === 'attractions' && <button className="button button-outline" type="button" onClick={() => { setEditingCatalog(null); setAttractionForm(blankAttraction); }}>Cancel</button>}</div></form>
        </section>
      </div>
      <div className="admin-grid catalog-lists">
        {[['hotels', hotels], ['attractions', attractions]].map(([collection, items]) => <section className="admin-panel" key={collection}><div className="panel-heading"><span className="eyebrow">{collection === 'hotels' ? t('HOTELS') : t('ATTRACTIONS')}</span><h2>{collection === 'hotels' ? t('Current hotels') : t('Current attractions')}</h2></div>{items.map((item) => <div className="catalog-admin-row" key={item.id}><div><strong>{displayName(item)}</strong><small>{collection === 'hotels' ? `${item.location || ''} · ${money(item.price_per_night || 0)} / ${t('night')} · ★ ${item.rating || '—'}` : `${money(item.entrance_fee || 0)} · ${item.description || ''}`}</small><small>{collection === 'hotels' ? `${(item.room_types || item.rooms || []).map((room) => typeof room === 'string' ? room : room.name || room.type).join(', ')} · ${(item.amenities || []).join(', ')}` : ''}</small></div><button type="button" className="button button-outline" onClick={() => editCatalogItem(collection, item)}>{t('Edit')}</button><button type="button" className="icon-button" aria-label={`Delete ${displayName(item)}`} onClick={() => removeCatalogItem(collection, item)}>×</button></div>)}</section>)}
      </div>
    </div>}

    {tab === 'bookings' && <section className="admin-panel queue-panel"><div className="panel-heading"><span className="eyebrow">{t('TOURIST TRIPS & PAYMENTS')}</span><h2>{t('Manage bookings')}</h2><p>{t('Filter trips, reassign guides, and verify tour payments. Hotel charges stay separate.')}</p></div>
      <label className="status-filter">{t('Filter by booking status')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="ALL">{t('All statuses')}</option>{Array.from(new Set(bookings.map((booking) => booking.booking_status || 'BOOKED'))).map((status) => <option key={status} value={status}>{t(statusText(status))}</option>)}</select></label>
      {filteredBookings.length ? <div className="admin-managed-bookings">{filteredBookings.map((booking) => <article className="admin-managed-booking" key={booking.id}><div className="booking-card-top"><div><span className="eyebrow">{t('BOOKING')} · {String(booking.id).slice(-8).toUpperCase()}</span><h2>{booking.tourist?.name || booking.tourist_name || t('Traveler')}</h2><p>{booking.tourist?.phone || booking.tourist?.email || ''}</p></div><span className={`status-pill status-${String(booking.booking_status || '').toLowerCase()}`}>{t(statusText(booking.booking_status))}</span></div>
        <div className="admin-booking-meta"><span>{t('Places')}: {(booking.attractions || []).map((place) => place.name).join(', ') || t('Not provided')}</span><span>{t('Arrival')}: {booking.arrival_date || booking.check_in || '—'} · {booking.arrival_time || booking.pickup_time || '—'}</span><span>{t('Guide arrival confirmation')}: {t(booking.arrival_confirmed_at ? 'Confirmed' : 'Awaiting guide confirmation')}</span><span>{t('Pickup')}: {booking.pickup_location || '—'} · {booking.transport_number || ''}</span><span>{t('Hotel')}: {displayName(booking.hotel || {})}</span><span>{t('Guide')}: {displayName(booking.guide || {})}</span><span>{t('Tour payment')}: {t(statusText(booking.tour_payment_status))} · {money(booking.tour_total || 0)}</span><span>{t('Hotel payment')}: {t('Pay at hotel')}</span></div>
        <div className="admin-inline-actions"><select aria-label={t('Reassign guide')} value={assignmentChoice[booking.id] || ''} onChange={(event) => setAssignmentChoice({ ...assignmentChoice, [booking.id]: event.target.value })}><option value="">{t('Reassign guide')}</option>{guides.map((guide) => <option key={guide.id} value={guide.id}>{guide.name}</option>)}</select><button type="button" className="button button-outline" onClick={() => assignGuide(booking)}>{t('Assign guide')}</button><button type="button" className="button button-primary" disabled={booking.payment_verified} onClick={() => verifyPayment(booking)}>{t(booking.payment_verified ? 'Payment verified' : 'Verify payment')}</button></div>
      </article>)}</div> : <EmptyState title="No bookings match." text="Choose another status or wait for a new booking." />}
    </section>}

    {tab === 'sms' && <section className="admin-panel queue-panel"><div className="panel-heading"><span className="eyebrow">{t('SIMULATED DELIVERY')}</span><h2>{t('SMS Logs')}</h2><p>{t('A local preview of the exact credentials sent to each guide. No SMS leaves this browser.')}</p></div>
      {smsLogs.length ? <div className="sms-log-list">{smsLogs.map((log) => <article className="sms-log-row" key={log.id}><div><strong>{log.guide_name} · {log.phone}</strong><small>{new Date(log.sent_at).toLocaleString()} · {t(log.status)}</small><p>{log.message}</p></div><div className="credentials-lines"><span>{t('Username')} <strong>{log.username}</strong></span><span>{t('Password')} <strong>{log.password}</strong></span></div></article>)}</div> : <EmptyState title="No SMS logs yet." text="Create a guide account to preview and log the simulated welcome message." />}
    </section>}

    {showSmsPreview && createdGuide && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowSmsPreview(false); }}><section className="sms-preview-modal" role="dialog" aria-modal="true" aria-labelledby="sms-preview-title"><button type="button" className="icon-button modal-close" aria-label={t('Close SMS preview')} onClick={() => setShowSmsPreview(false)}>×</button><span className="eyebrow">{t(DEMO_MODE ? 'SIMULATED SMS · SAVED TO SMS LOGS' : 'ONE-TIME CREDENTIALS · COPY BEFORE CLOSING')}</span><h2 id="sms-preview-title">{t(DEMO_MODE ? 'Guide welcome message' : 'Guide credentials')}</h2><p>{t('To')}: {createdGuide.phone}</p><div className="sms-message">{createdGuide.sms}</div><div className="credentials-lines"><span>{t('Username')} <strong>{createdGuide.username}</strong></span><span>{t('Password')} <strong>{createdGuide.password}</strong></span></div><button type="button" className="button button-primary" onClick={() => setShowSmsPreview(false)}>{t('Done')}</button></section></div>}
  </div></main>;
}

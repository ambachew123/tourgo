import { useCallback, useEffect, useState } from 'react';
import { api, DEMO_MODE, listFrom } from '../services/api';
import { demoAttractions, demoGuides, demoHotels, displayName, money, readDemoList, writeDemoList } from '../data/demo';
import { EmptyState, Notice, PageHeading, Spinner, SubmitButton } from '../components/UI';
import { useLanguage } from '../context/LanguageContext';

const blankGuide = { username: '', email: '', password: '', phone: '', languages: '', price_per_tour: '' };
const blankHotel = { name: '', location: '', price_per_night: '', available_rooms: '' };
const blankAttraction = { name: '', description: '', entrance_fee: '' };

export default function AdminDashboard() {
  const { t } = useLanguage();
  const [tab, setTab] = useState('guides');
  const [guides, setGuides] = useState([]);
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [guideForm, setGuideForm] = useState(blankGuide);
  const [hotelForm, setHotelForm] = useState(blankHotel);
  const [attractionForm, setAttractionForm] = useState(blankAttraction);
  const [createdGuide, setCreatedGuide] = useState(null);
  const [assignmentChoice, setAssignmentChoice] = useState({});
  const [showPassword, setShowPassword] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      if (DEMO_MODE) {
        setGuides(readDemoList('guides', demoGuides));
        setQueue([]);
        return;
      }
      const [guideData, queueData] = await Promise.all([
        api.get('/api/admin/guides'),
        api.get('/api/admin/bookings?booking_status=NEEDS_REASSIGNMENT'),
      ]);
      setGuides(listFrom(guideData, 'guides'));
      setQueue(listFrom(queueData, 'bookings'));
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const createGuide = async (event) => {
    event.preventDefault();
    if (!guideForm.username.trim() || !guideForm.email.trim() || guideForm.password.length < 8 || !guideForm.phone.trim() || !guideForm.languages.trim() || Number(guideForm.price_per_tour) <= 0) {
      setError(t('Complete every guide field. Passwords must be at least 8 characters and the per-tour fee must be above zero.'));
      return;
    }
    setError(''); setMessage(''); setBusy(true);
    const payload = { ...guideForm, username: guideForm.username.trim(), email: guideForm.email.trim(), phone: guideForm.phone.trim(), languages: guideForm.languages.split(',').map((language) => language.trim()).filter(Boolean), price_per_tour: Number(guideForm.price_per_tour) };
    try {
      if (DEMO_MODE) {
        const safeProfile = {
          username: payload.username,
          email: payload.email,
          phone: payload.phone,
          languages: payload.languages,
          price_per_tour: payload.price_per_tour,
          id: `demo-guide-${Date.now()}`,
          name: payload.username,
          rating: 5,
          reviews: 0,
          verified: true,
        };
        const savedGuides = readDemoList('guides', demoGuides);
        writeDemoList('guides', [safeProfile, ...savedGuides]);
        setCreatedGuide({ ...safeProfile, password: payload.password });
        setGuideForm(blankGuide);
        setMessage(t('Demo guide created in this browser. Share these credentials with the guide.'));
        await load();
        return;
      }
      const result = await api.post('/api/admin/guides', payload);
      setCreatedGuide({ ...payload, ...(result?.guide || result?.data || result || {}) });
      setGuideForm(blankGuide);
      setMessage(t('Guide account created. Share these sign-in credentials securely.'));
      await load();
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };

  const createCatalogItem = async (event, kind) => {
    event.preventDefault();
    const isHotel = kind === 'hotel';
    const form = isHotel ? hotelForm : attractionForm;
    const path = isHotel ? '/api/admin/hotels' : '/api/admin/attractions';
    const requiredMissing = isHotel
      ? !form.name.trim() || !form.location.trim() || Number(form.price_per_night) <= 0 || !form.available_rooms || Number(form.available_rooms) < 1
      : !form.name.trim() || !form.description.trim() || form.entrance_fee === '' || Number(form.entrance_fee) < 0;
    if (requiredMissing) { setError(t('Complete the required fields with valid prices.')); return; }
    const payload = isHotel
      ? { ...form, name: form.name.trim(), location: form.location.trim(), price_per_night: Number(form.price_per_night), available_rooms: Number(form.available_rooms) }
      : { ...form, name: form.name.trim(), description: form.description.trim(), entrance_fee: Number(form.entrance_fee) };
    setError(''); setMessage(''); setBusy(true);
    try {
      if (DEMO_MODE) {
        const collection = isHotel ? 'hotels' : 'attractions';
        const defaults = isHotel ? demoHotels : demoAttractions;
        const existing = readDemoList(collection, defaults);
        writeDemoList(collection, [{ ...payload, id: `demo-${collection}-${Date.now()}` }, ...existing]);
        setMessage(t(`Demo ${isHotel ? 'hotel' : 'attraction'} added in this browser.`));
        if (isHotel) setHotelForm(blankHotel); else setAttractionForm(blankAttraction);
        return;
      }
      await api.post(path, payload);
      setMessage(t(`${isHotel ? 'Hotel' : 'Attraction'} added to the catalog.`));
      if (isHotel) setHotelForm(blankHotel); else setAttractionForm(blankAttraction);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };

  const reassign = async (booking) => {
    const guideId = assignmentChoice[booking.id];
    if (!guideId) { setError(t('Choose a replacement guide first.')); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      await api.patch(`/api/admin/bookings/${booking.id}/reassign-guide`, { guide_id: guideId });
      setMessage(t('A replacement guide has been assigned.'));
      await load();
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };

  const copyCredentials = async () => {
    try {
      await navigator.clipboard.writeText(`TOURGO guide login\nUsername: ${createdGuide.username}\nEmail: ${createdGuide.email}\nTemporary password: ${createdGuide.password}`);
      setMessage(t('Guide credentials copied. Share them directly with the guide.'));
    } catch { setError(t('Could not copy credentials. You can select and copy them manually.')); }
  };

  return <main className="inner-page"><div className="content-shell dashboard-shell">
    <PageHeading eyebrow="THE PEOPLE BEHIND THE GOOD TRIPS" title="Admin dashboard." text="Bring local talent into the fold and keep trips moving." />
    <div className="admin-tabs" role="tablist"><button className={tab === 'guides' ? 'active' : ''} onClick={() => setTab('guides')}>{t('Tour guides')}</button><button className={tab === 'catalog' ? 'active' : ''} onClick={() => setTab('catalog')}>{t('Manage catalog')}</button><button className={tab === 'queue' ? 'active' : ''} onClick={() => setTab('queue')}>{t('Reassignment queue')} <span>{queue.length}</span></button></div>
    <Notice kind="success">{message}</Notice><Notice>{error}</Notice>
    {tab === 'guides' && <div className="admin-grid"><section className="admin-panel"><div className="panel-heading"><span className="eyebrow">{t('ADD TO YOUR LOCAL NETWORK')}</span><h2>{t('Create a guide account')}</h2><p>{t('Guide accounts are created by the TOURGO team.')}</p></div>
      <form className="admin-form" onSubmit={createGuide}>
        <div className="form-grid"><label>{t('Username')}<input value={guideForm.username} onChange={(e) => setGuideForm({ ...guideForm, username: e.target.value })} autoComplete="off" /></label><label>{t('Email')}<input type="email" value={guideForm.email} onChange={(e) => setGuideForm({ ...guideForm, email: e.target.value })} /></label>
          <label className="password-field">{t('Temporary password')}<div className="password-input"><input type={showPassword ? 'text' : 'password'} value={guideForm.password} onChange={(e) => setGuideForm({ ...guideForm, password: e.target.value })} autoComplete="new-password" /><button type="button" onClick={() => setShowPassword(!showPassword)}>{t(showPassword ? 'Hide' : 'Show')}</button></div></label>
          <label>{t('Phone')}<input value={guideForm.phone} onChange={(e) => setGuideForm({ ...guideForm, phone: e.target.value })} /></label>
          <label>{t('Languages')} <span className="optional">({t('comma separated')})</span><input value={guideForm.languages} onChange={(e) => setGuideForm({ ...guideForm, languages: e.target.value })} placeholder="Amharic, English" /></label>
          <label>{t('Price per tour')} <span className="optional">(ETB)</span><input type="number" min="1" value={guideForm.price_per_tour} onChange={(e) => setGuideForm({ ...guideForm, price_per_tour: e.target.value })} /></label></div>
        <SubmitButton busy={busy} className="button button-primary">{t('Create guide account')} <span>↗</span></SubmitButton>
      </form>
      {createdGuide && <div className="created-credentials"><div><span className="eyebrow">{t('ACCOUNT READY')}</span><strong>{createdGuide.username}</strong><p>{t('Send the guide these credentials so they can sign in.')}</p></div><div className="credentials-lines"><span>{t('Email')} <strong>{createdGuide.email}</strong></span><span>{t('Password')} <strong>{showPassword ? createdGuide.password : '••••••••'}</strong></span></div><button type="button" className="button button-outline" onClick={copyCredentials}>{t('Copy credentials')}</button></div>}
      </section>
      <section className="admin-panel"><div className="panel-heading"><span className="eyebrow">{t('YOUR LOCAL NETWORK')}</span><h2>{t('Active tour guides')} <span className="count-pill">{guides.length}</span></h2></div>{loading ? <Spinner /> : guides.length ? <div className="admin-guide-list">{guides.map((guide) => <div className="admin-guide-row" key={guide.id || guide.email}><span className="admin-guide-avatar">{displayName(guide).charAt(0)}</span><div><strong>{displayName(guide)}</strong><small>{guide.email || guide.username}</small></div><span>{money(guide.price_per_tour ?? guide.pricePerTour ?? guide.price_per_day ?? guide.pricePerDay)}<small> / {t('tour')}</small></span></div>)}</div> : <p className="muted-copy">{t('No guides in the catalog yet.')}</p>}</section></div>}
    {tab === 'catalog' && <div className="admin-grid"><section className="admin-panel"><div className="panel-heading"><span className="eyebrow">{t('PLACES TO STAY')}</span><h2>{t('Add a hotel')}</h2><p>{t('Hotel charges are paid by travelers at the property.')}</p></div><form className="admin-form" onSubmit={(e) => createCatalogItem(e, 'hotel')}><label>{t('Hotel name')}<input value={hotelForm.name} onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value })} /></label><label>{t('Location')}<input value={hotelForm.location} onChange={(e) => setHotelForm({ ...hotelForm, location: e.target.value })} /></label><div className="form-grid"><label>{t('Price per night (ETB)')}<input type="number" min="1" value={hotelForm.price_per_night} onChange={(e) => setHotelForm({ ...hotelForm, price_per_night: e.target.value })} /></label><label>{t('Available rooms')}<input type="number" min="0" value={hotelForm.available_rooms} onChange={(e) => setHotelForm({ ...hotelForm, available_rooms: e.target.value })} /></label></div><SubmitButton busy={busy} className="button button-primary">{t('Add hotel')} <span>↗</span></SubmitButton></form></section>
      <section className="admin-panel"><div className="panel-heading"><span className="eyebrow">{t('PLACES TO REMEMBER')}</span><h2>{t('Add an attraction')}</h2><p>{t('Share the stories and places that make Gondar special.')}</p></div><form className="admin-form" onSubmit={(e) => createCatalogItem(e, 'attraction')}><label>{t('Attraction name')}<input value={attractionForm.name} onChange={(e) => setAttractionForm({ ...attractionForm, name: e.target.value })} /></label><label>{t('Description')}<textarea rows="4" value={attractionForm.description} onChange={(e) => setAttractionForm({ ...attractionForm, description: e.target.value })} /></label><label>{t('Entrance fee (ETB)')}<input type="number" min="0" value={attractionForm.entrance_fee} onChange={(e) => setAttractionForm({ ...attractionForm, entrance_fee: e.target.value })} /></label><SubmitButton busy={busy} className="button button-primary">{t('Add attraction')} <span>↗</span></SubmitButton></form></section></div>}
    {tab === 'queue' && <section className="admin-panel queue-panel"><div className="panel-heading"><span className="eyebrow">{t('NEEDS A NEW LOCAL')}</span><h2>{t('Reassignment queue')}</h2><p>{t('Reassign a guide without affecting the hotel reservation.')}</p></div>{loading ? <Spinner /> : queue.length ? <div className="queue-list">{queue.map((booking) => <div className="queue-row" key={booking.id}><div><strong>{displayName(booking.hotel || {})}</strong><span>{booking.tourist?.name || booking.tourist_name || t('Traveler')} · {booking.check_in || booking.checkIn || t('Dates not set')}</span><small>{booking.rejection_reason || t('Guide reassignment requested')}</small></div><div className="queue-controls"><select aria-label={t('Replacement guide')} value={assignmentChoice[booking.id] || ''} onChange={(event) => setAssignmentChoice({ ...assignmentChoice, [booking.id]: event.target.value })}><option value="">{t('Select guide')}</option>{guides.map((guide) => <option key={guide.id} value={guide.id}>{displayName(guide)}</option>)}</select><SubmitButton busy={busy} onClick={() => reassign(booking)}>{t('Assign guide')}</SubmitButton></div></div>)}</div> : <EmptyState title="The queue is clear." text="Bookings needing a new guide will appear here." />}</section>}
  </div></main>;
}

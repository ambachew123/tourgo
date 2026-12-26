import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PriceBreakdown, { tripDays, tourTotal } from '../components/PriceBreakdown';
import { Notice, PageHeading, Spinner, SubmitButton } from '../components/UI';
import { demoAttractions, demoGuides, demoHotels, displayName, money } from '../data/demo';
import { useAuth } from '../context/auth/AuthContext';
import { useDemoData } from '../context/DemoDataContext';
import { api, DEMO_MODE, listFrom } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const steps = ['Your stay', 'Your guide', 'The places', 'Your plan'];
const defaultRoomOptions = ['Standard room', 'Twin room', 'Deluxe room'];
const paymentMethods = ['Telebirr', 'Chapa', 'Card', 'Bank Transfer'];

function roomOptionsFor(hotel) {
  return [hotel?.rooms, hotel?.room_types, hotel?.roomTypes]
    .find((candidate) => Array.isArray(candidate) && candidate.length > 0) || defaultRoomOptions;
}

function roomLabel(room, index) {
  if (!room || typeof room !== 'object') return room;
  return room.name || room.room_type || room.type || `Room ${index + 1}`;
}

function selectedRoomLabel(hotel, selection) {
  if (selection.roomType) return selection.roomType;
  const room = roomOptionsFor(hotel).find((option) => String(option.id ?? option.room_id ?? '') === String(selection.roomId));
  return room ? roomLabel(room, 0) : 'Selected room';
}

export default function BookingWizard() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { hotels: savedHotels, guides: savedGuides, attractions: savedAttractions, addBooking } = useDemoData();
  const [step, setStep] = useState(0);
  const [catalog, setCatalog] = useState({ hotels: demoHotels, guides: demoGuides, attractions: demoAttractions });
  const [selection, setSelection] = useState({
    hotel: null, guide: null, attractions: [], checkIn: '', checkOut: '', pickupLocation: '',
    arrivalDate: '', arrivalTime: '09:00', transportNumber: '', guests: 1, roomId: '', roomType: '',
    paymentMethod: 'Telebirr', payerName: '', paymentAccount: '',
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    if (DEMO_MODE) {
      setCatalog({ hotels: savedHotels, guides: savedGuides, attractions: savedAttractions });
      setNotice('Demo preview: sample listings and changes are stored in this browser.');
      setLoading(false);
      return () => { active = false; };
    }
    Promise.all([
      api.get('/api/hotels').then((data) => listFrom(data, 'hotels')),
      api.get('/api/guides').then((data) => listFrom(data, 'guides')),
      api.get('/api/attractions').then((data) => listFrom(data, 'attractions')),
    ]).then(([hotelList, guideList, attractionList]) => {
      if (active) setCatalog({
        hotels: hotelList.length ? hotelList : demoHotels,
        guides: guideList.length ? guideList : demoGuides,
        attractions: attractionList.length ? attractionList : demoAttractions,
      });
    }).catch((loadError) => {
      if (active) setNotice(loadError.message);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [savedHotels, savedGuides, savedAttractions]);

  const days = useMemo(() => tripDays(selection.checkIn, selection.checkOut), [selection.checkIn, selection.checkOut]);
  const total = useMemo(() => tourTotal(selection.guide, selection.attractions, selection.guests), [selection.guide, selection.attractions, selection.guests]);
  const toggleAttraction = (place) => setSelection((current) => ({
    ...current,
    attractions: current.attractions.some((item) => item.id === place.id)
      ? current.attractions.filter((item) => item.id !== place.id)
      : [...current.attractions, place],
  }));

  const continueStep = () => {
    setError('');
    if (step === 0) {
      if (!selection.hotel) return setError('Choose a hotel to continue.');
      if (!selection.roomId && !selection.roomType) return setError('Choose a room preference to continue.');
      if (!selection.checkIn || !selection.checkOut || selection.checkOut <= selection.checkIn) return setError('Choose a check-out date after your check-in date.');
      if (!selection.pickupLocation.trim()) return setError('Tell your guide where to meet you.');
      if (!selection.arrivalDate || !selection.arrivalTime) return setError('Add your arrival date and time.');
      if (!Number.isInteger(Number(selection.guests)) || Number(selection.guests) < 1) return setError('Enter at least one guest.');
    }
    if (step === 1 && !selection.guide) return setError('Choose a local guide to continue.');
    if (step === 2 && !selection.attractions.length) return setError('Choose at least one place to visit.');
    setStep((current) => Math.min(current + 1, 3));
  };

  const confirmBooking = async (event) => {
    event.preventDefault();
    if (!selection.payerName.trim() || !selection.paymentAccount.trim()) {
      setError('Enter the payer name and payment account or phone to continue.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const receipt = {
        reference: `TG-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        method: selection.paymentMethod,
        amount: total,
        currency: 'ETB',
        paid_at: new Date().toISOString(),
        status: 'PAID',
      };
      if (DEMO_MODE) {
        addBooking({
          tourist_id: user?.id,
          tourist: { id: user?.id, name: user?.name || 'Tourist', email: user?.email, phone: user?.phone },
          hotel: selection.hotel,
          guide: selection.guide,
          guide_id: selection.guide.id,
          attractions: selection.attractions,
          room_id: selection.roomId || undefined,
          room_type: selection.roomType || undefined,
          check_in: selection.checkIn,
          check_out: selection.checkOut,
          arrival_date: selection.arrivalDate,
          arrival_time: selection.arrivalTime,
          transport_number: selection.transportNumber.trim(),
          guests: Number(selection.guests),
          pickup_location: selection.pickupLocation.trim(),
          pickup_time: selection.arrivalTime,
          booking_status: 'PENDING_PICKUP',
          assignment_status: 'ACCEPTED',
          tour_payment_status: 'PAID',
          hotel_payment_status: 'PAY_AT_HOTEL',
          tour_total: total,
          payment_method: selection.paymentMethod,
          payment_receipt: { ...receipt, payer_name: selection.payerName.trim(), account_hint: `****${selection.paymentAccount.trim().slice(-4)}` },
        });
        navigate('/bookings', { replace: true, state: { message: `Payment complete. Your booking reference is ${receipt.reference}. The hotel is payable directly at the property.` } });
        return;
      }
      await api.post('/api/bookings', {
        hotel_id: selection.hotel.id,
        room_id: selection.roomId || undefined,
        room_type: selection.roomType || undefined,
        check_in: selection.checkIn,
        check_out: selection.checkOut,
        arrival_date: selection.arrivalDate,
        arrival_time: selection.arrivalTime,
        transport_number: selection.transportNumber.trim(),
        guests: Number(selection.guests),
        pickup_location: selection.pickupLocation.trim(),
        pickup_time: selection.arrivalTime,
        guide_id: selection.guide.id,
        attraction_ids: selection.attractions.map((place) => place.id),
        payment_method: selection.paymentMethod,
      });
      navigate('/bookings', { replace: true, state: { message: 'Your trip details have been submitted. Your hotel room is payable directly at the property.' } });
    } catch (requestError) {
      setError(requestError.message || 'Your booking could not be confirmed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return <main className="inner-page">
    <div className="content-shell booking-shell">
      <Link to="/" className="back-link">← {t('Back to discovery')}</Link>
      <PageHeading eyebrow="A GONDAR TRIP, YOUR WAY" title="Let’s make a plan." text="Choose your stay first. Your guide and the good stories come next." />
      <div className="wizard-progress">{steps.map((label, index) => <div className={`wizard-step ${index === step ? 'current' : ''} ${index < step ? 'complete' : ''}`} key={label}><span>{index < step ? '✓' : `0${index + 1}`}</span><small>{t(label)}</small></div>)}</div>
      <Notice kind="info">{notice}</Notice><Notice>{error}</Notice>
      {loading && step === 0 ? <Spinner label="Finding places to stay..." /> : <div className="wizard-layout">
        <section className="wizard-main">
          {step === 0 && <>
            <div className="wizard-title"><span className="eyebrow">{t('01 — STAY')}</span><h2>{t('Where will you land?')}</h2><p>{t('Choose a hotel. You’ll pay for your room directly at the hotel.')}</p></div>
            <div className="select-hotel-list">{catalog.hotels.map((hotel) => {
              const rooms = roomOptionsFor(hotel);
              const first = rooms[0];
              const hasRoomIds = rooms.every((room) => room && typeof room === 'object' && (room.id ?? room.room_id) != null);
              return <button type="button" key={hotel.id || hotel.name} onClick={() => setSelection((current) => ({
                ...current,
                hotel,
                roomId: hasRoomIds ? String(first.id ?? first.room_id) : '',
                roomType: hasRoomIds ? '' : roomLabel(first, 0),
              }))} className={`select-hotel ${selection.hotel?.id === hotel.id ? 'selected' : ''}`}>
                <img src={hotel.image || hotel.photo_url || demoHotels[0].image} alt="" /><span className="select-hotel-copy"><strong>{displayName(hotel)}</strong><small>{t(hotel.location || hotel.address || 'Gondar, Ethiopia')}</small><small>★ {hotel.rating || '4.8'} · {hotel.available_rooms ?? hotel.availableRooms ?? t('Several')} {t('rooms available')}</small></span><span className="select-hotel-price"><strong>{money(hotel.price_per_night ?? hotel.pricePerNight)}</strong><small>/ {t('night')}</small></span><span className="select-radio">{selection.hotel?.id === hotel.id ? '✓' : ''}</span>
              </button>;
            })}</div>
            {selection.hotel && <div className="pay-at-hotel"><span>🏨</span><div><strong>{t('Pay at Hotel — No online hotel charge')}</strong><p>{t('Your hotel room cost is kept separate from tour checkout.')}</p></div></div>}
            {selection.hotel && <>
              <label className="room-picker">{t('Room preference')}<select value={selection.roomId || selection.roomType} onChange={(event) => {
                const rooms = roomOptionsFor(selection.hotel);
                const hasIds = rooms.every((room) => room && typeof room === 'object' && (room.id ?? room.room_id) != null);
                setSelection({ ...selection, roomId: hasIds ? event.target.value : '', roomType: hasIds ? '' : event.target.value });
              }}><option value="">{t('Choose a room')}</option>{roomOptionsFor(selection.hotel).map((room, index) => {
                const hasIds = room && typeof room === 'object' && (room.id ?? room.room_id) != null;
                const value = hasIds ? String(room.id ?? room.room_id) : roomLabel(room, index);
                return <option key={value} value={value}>{t(roomLabel(room, index))}</option>;
              })}</select></label>
              {selection.hotel.amenities?.length > 0 && <p className="catalog-meta"><strong>{t('Amenities')}:</strong> {selection.hotel.amenities.join(' · ')}</p>}
            </>}
            <div className="form-grid booking-fields">
              <label>{t('Check-in')}<input type="date" min={new Date().toISOString().slice(0, 10)} value={selection.checkIn} onChange={(e) => setSelection({ ...selection, checkIn: e.target.value })} /></label>
              <label>{t('Check-out')}<input type="date" min={selection.checkIn || new Date().toISOString().slice(0, 10)} value={selection.checkOut} onChange={(e) => setSelection({ ...selection, checkOut: e.target.value })} /></label>
              <label>{t('Arrival date')}<input type="date" min={new Date().toISOString().slice(0, 10)} value={selection.arrivalDate} onChange={(e) => setSelection({ ...selection, arrivalDate: e.target.value })} /></label>
              <label>{t('Arrival time')}<input type="time" value={selection.arrivalTime} onChange={(e) => setSelection({ ...selection, arrivalTime: e.target.value })} /></label>
              <label>{t('Pickup location')}<input value={selection.pickupLocation} onChange={(e) => setSelection({ ...selection, pickupLocation: e.target.value })} placeholder={t('Hotel, airport, or landmark')} /></label>
              <label>{t('Flight / bus number')}<input value={selection.transportNumber} onChange={(e) => setSelection({ ...selection, transportNumber: e.target.value })} placeholder={t('Optional')} /></label>
              <label>{t('Number of guests')}<input type="number" min="1" max="20" value={selection.guests} onChange={(e) => setSelection({ ...selection, guests: e.target.value })} /></label>
            </div>
          </>}
          {step === 1 && <><div className="wizard-title"><span className="eyebrow">{t('02 — YOUR GUIDE')}</span><h2>{t('Meet your local.')}</h2><p>{t('Choose someone who’ll make Gondar feel like your own.')}</p></div><div className="wizard-guide-list">{catalog.guides.map((guide) => <button type="button" key={guide.id || guide.name} className={`wizard-guide ${selection.guide?.id === guide.id ? 'selected' : ''}`} onClick={() => setSelection({ ...selection, guide })}>
            <img src={guide.image || guide.photo_url || demoGuides[0].image} alt="" /><div><strong>{displayName(guide)} {guide.verified !== false && <span className="verified">✓ {t('Verified')}</span>}</strong><p>{Array.isArray(guide.languages) ? guide.languages.map((language) => t(language)).join(' · ') : t(guide.languages || 'English · Amharic')}</p><span className="guide-rating">★ {guide.rating || '4.9'} · {t(guide.specialty || 'Local expert')}</span><small className="guide-availability">{t(guide.availability || 'Availability confirmed after booking')}</small></div><strong className="wizard-rate">{money(guide.price_per_tour ?? guide.pricePerTour ?? guide.price_per_day ?? guide.pricePerDay)}<small> / {t('tour')}</small></strong><span className="select-radio">{selection.guide?.id === guide.id ? '✓' : ''}</span>
          </button>)}</div></>}
          {step === 2 && <><div className="wizard-title"><span className="eyebrow">{t('03 — YOUR ITINERARY')}</span><h2>{t('What speaks to you?')}</h2><p>{t('Pick the places you’d love to explore. Your guide will take it from there.')}</p></div><div className="wizard-attractions">{catalog.attractions.map((place) => {
            const chosen = selection.attractions.some((item) => item.id === place.id);
            return <button type="button" key={place.id || place.name} onClick={() => toggleAttraction(place)} className={`wizard-place ${chosen ? 'selected' : ''}`}><img src={place.image || place.photo_url || demoAttractions[0].image} alt="" /><span className="wizard-place-copy"><strong>{t(displayName(place))}</strong><small>{t(place.description || 'A must-see Gondar landmark.')}</small><b>{money(place.entrance_fee ?? place.entranceFee)} <small>{t('entry')}</small></b></span><span className="check-square">{chosen ? '✓' : '+'}</span></button>;
          })}</div></>}
          {step === 3 && <><div className="wizard-title"><span className="eyebrow">{t('04 — YOUR PLAN')}</span><h2>{t('Looks like a good trip.')}</h2><p>{t('Review your plans and pay for the tour only. Hotel payment is separate.')}</p></div><div className="confirm-summary">
            <div><span className="summary-icon">⌂</span><div><small>{t('YOUR STAY · PAY AT HOTEL')}</small><strong>{displayName(selection.hotel)}</strong><p>{t(selectedRoomLabel(selection.hotel, selection))} · {selection.checkIn} → {selection.checkOut} · {days} {t(days === 1 ? 'night' : 'nights')}</p></div></div>
            <div><span className="summary-icon">✳</span><div><small>{t('YOUR LOCAL GUIDE')}</small><strong>{displayName(selection.guide)}</strong><p>{t('Pickup at')} {selection.pickupLocation}, {selection.arrivalDate} · {selection.arrivalTime}</p></div></div>
            <div><span className="summary-icon">⌖</span><div><small>{t('ON YOUR ITINERARY')}</small><strong>{selection.attractions.map((place) => t(displayName(place))).join(', ')}</strong><p>{selection.guests} {t(selection.guests === 1 ? 'guest' : 'guests')} · {selection.transportNumber || t('Transport details not provided')}</p></div></div>
          </div>
            <form className="checkout-form" onSubmit={confirmBooking}>
              <h3>{t('Simulated tour checkout')}</h3>
              <p>{t('No real payment is processed. Your hotel is paid separately at the property.')}</p>
              <label>{t('Payment method')}<select value={selection.paymentMethod} onChange={(e) => setSelection({ ...selection, paymentMethod: e.target.value })}>{paymentMethods.map((method) => <option key={method}>{method}</option>)}</select></label>
              <div className="form-grid"><label>{t('Payer name')}<input value={selection.payerName} onChange={(e) => setSelection({ ...selection, payerName: e.target.value })} autoComplete="name" /></label><label>{t('Payment phone / account')}<input value={selection.paymentAccount} onChange={(e) => setSelection({ ...selection, paymentAccount: e.target.value })} placeholder={t('Phone, account, or card last four')} /></label></div>
              <div className="checkout-total"><span>{t('Tour only · hotel excluded')}</span><strong>{money(total)}</strong></div>
              <SubmitButton busy={busy} className="button button-primary button-full">{t('Pay and confirm trip')} <span>↗</span></SubmitButton>
            </form>
          </>}
          <div className="wizard-actions">{step > 0 && <button className="button button-outline" type="button" onClick={() => { setError(''); setStep((current) => current - 1); }}>← {t('Back')}</button>}
            {step < 3 && <button className="button button-primary" type="button" onClick={continueStep}>{t('Continue')} <span>→</span></button>}</div>
        </section>
        <aside className="wizard-aside">{step > 0 && <div className="mini-stay"><img src={selection.hotel?.image || demoHotels[0].image} alt="" /><div><small>{t('YOUR STAY · PAY AT HOTEL')}</small><strong>{selection.hotel ? displayName(selection.hotel) : t('Choose your stay')}</strong><span>{selection.checkIn ? `${selection.checkIn} → ${selection.checkOut || t('choose check-out')}` : t('Dates to be selected')}</span></div></div>}
          <PriceBreakdown guide={selection.guide} attractions={selection.attractions} guests={selection.guests} />
          <p className="aside-assurance">🔒 {t('Your hotel room is never charged through TOURGO.')}</p>
        </aside>
      </div>}
    </div>
  </main>;
}

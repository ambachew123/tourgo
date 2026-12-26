import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PriceBreakdown, { tripDays } from '../components/PriceBreakdown';
import { Notice, PageHeading, Spinner, SubmitButton } from '../components/UI';
import { demoAttractions, demoGuides, demoHotels, displayName, money, readDemoList, writeDemoList } from '../data/demo';
import { api, DEMO_MODE, listFrom } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const steps = ['Your stay', 'Your guide', 'The places', 'Your plan'];
const defaultRoomOptions = ['Standard room', 'Twin room', 'Deluxe room'];

function roomOptionsFor(hotel) {
  const options = [hotel?.rooms, hotel?.room_types, hotel?.roomTypes]
    .find((candidate) => Array.isArray(candidate) && candidate.length > 0);
  return options || defaultRoomOptions;
}

function roomHasIds(rooms) {
  return rooms.every((room) => room && typeof room === 'object' && (room.id ?? room.room_id) != null);
}

function roomId(room) {
  return room && typeof room === 'object' ? String(room.id ?? room.room_id ?? '') : '';
}

function roomLabel(room, index) {
  if (!room || typeof room !== 'object') return room;
  return room.name || room.room_type || room.type || `Room ${index + 1}`;
}

function selectedRoomLabel(hotel, selection) {
  if (selection.roomType) return selection.roomType;
  const room = roomOptionsFor(hotel).find((option) => roomId(option) === String(selection.roomId));
  return room ? roomLabel(room, 0) : 'Selected room';
}

export default function BookingWizard() {
  const { t } = useLanguage();
  const [step, setStep] = useState(0);
  const [catalog, setCatalog] = useState({ hotels: demoHotels, guides: demoGuides, attractions: demoAttractions });
  const [selection, setSelection] = useState({
    hotel: null, guide: null, attractions: [], checkIn: '', checkOut: '', pickupLocation: '', pickupTime: '09:00', roomId: '', roomType: '',
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    if (DEMO_MODE) {
      try {
        setCatalog({
          hotels: readDemoList('hotels', demoHotels),
          guides: readDemoList('guides', demoGuides),
          attractions: readDemoList('attractions', demoAttractions),
        });
        setNotice('Demo preview: sample listings and any changes are stored in this browser.');
      } catch (readError) {
        setNotice(readError.message);
      }
      setLoading(false);
      return () => { active = false; };
    }
    Promise.all([
      api.get('/api/hotels').then((data) => ({ value: listFrom(data, 'hotels'), error: false })).catch(() => ({ value: demoHotels, error: true })),
      api.get('/api/guides').then((data) => ({ value: listFrom(data, 'guides'), error: false })).catch(() => ({ value: demoGuides, error: true })),
      api.get('/api/attractions').then((data) => ({ value: listFrom(data, 'attractions'), error: false })).catch(() => ({ value: demoAttractions, error: true })),
    ]).then(([hotelResult, guideResult, attractionResult]) => {
      if (active) {
        const hotels = hotelResult.value;
        const guides = guideResult.value;
        const attractions = attractionResult.value;
        setCatalog({
          hotels: hotels.length ? hotels : demoHotels,
          guides: guides.length ? guides : demoGuides,
          attractions: attractions.length ? attractions : demoAttractions,
        });
        const unavailable = [
          hotelResult.error && 'hotels',
          guideResult.error && 'guides',
          attractionResult.error && 'attractions',
        ].filter(Boolean);
        if (unavailable.length) setNotice(`Showing preview ${unavailable.join(', ')} listings because live catalog data could not be loaded.`);
      }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const days = useMemo(() => tripDays(selection.checkIn, selection.checkOut), [selection.checkIn, selection.checkOut]);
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
    }
    if (step === 1 && !selection.guide) return setError('Choose a local guide to continue.');
    if (step === 2 && !selection.attractions.length) return setError('Choose at least one place to visit.');
    setStep((current) => Math.min(current + 1, 3));
  };

  const confirmBooking = async () => {
    setBusy(true);
    setError('');
    try {
      if (DEMO_MODE) {
        const booking = {
          id: `demo-booking-${Date.now()}`,
          hotel: selection.hotel,
          guide: selection.guide,
          attractions: selection.attractions,
          room_id: selection.roomId || undefined,
          room_type: selection.roomType || undefined,
          check_in: selection.checkIn,
          check_out: selection.checkOut,
          pickup_location: selection.pickupLocation.trim(),
          pickup_time: selection.pickupTime,
          booking_status: 'BOOKED',
          assignment_status: 'PENDING',
          tour_payment_status: 'PENDING',
          hotel_payment_status: 'PAY_AT_HOTEL',
        };
        const stored = JSON.parse(localStorage.getItem('tourgo_demo_bookings') || '[]');
        if (!Array.isArray(stored)) throw new Error('Saved demo bookings are invalid. Clear this browser’s TOURGO demo data and try again.');
        localStorage.setItem('tourgo_demo_bookings', JSON.stringify([booking, ...stored]));
        navigate('/bookings', { replace: true, state: { message: 'Demo booking saved in this browser. The hotel is payable directly at the property.' } });
        return;
      }
      await api.post('/api/bookings', {
        hotel_id: selection.hotel.id,
        room_id: selection.roomId || undefined,
        room_type: selection.roomType || undefined,
        check_in: selection.checkIn,
        check_out: selection.checkOut,
        pickup_location: selection.pickupLocation.trim(),
        pickup_time: selection.pickupTime,
        guide_id: selection.guide.id,
        attraction_ids: selection.attractions.map((place) => place.id),
      });
      navigate('/bookings', { replace: true, state: { message: 'Your Gondar trip is booked. Your hotel room is payable directly at the property.' } });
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
            <div className="select-hotel-list">{catalog.hotels.map((hotel) => <button type="button" key={hotel.id || hotel.name} onClick={() => {
              const roomOptions = roomOptionsFor(hotel);
              const firstRoom = roomOptions[0];
              const hasRoomIds = roomHasIds(roomOptions);
              setSelection((current) => ({
                ...current,
                hotel,
                roomId: hasRoomIds ? roomId(firstRoom) : '',
                roomType: hasRoomIds ? '' : roomLabel(firstRoom, 0),
              }));
            }} className={`select-hotel ${selection.hotel?.id === hotel.id ? 'selected' : ''}`}>
              <img src={hotel.image || hotel.photo_url || demoHotels[0].image} alt="" /><span className="select-hotel-copy"><strong>{displayName(hotel)}</strong><small>{t(hotel.location || hotel.address || 'Gondar, Ethiopia')}</small><small>{hotel.available_rooms ?? hotel.availableRooms ?? t('Several')} {t('rooms available')}</small></span><span className="select-hotel-price"><strong>{money(hotel.price_per_night ?? hotel.pricePerNight)}</strong><small>/ {t('night')}</small></span><span className="select-radio">{selection.hotel?.id === hotel.id ? '✓' : ''}</span>
            </button>)}</div>
            {selection.hotel && <div className="pay-at-hotel"><span>🏨</span><div><strong>{t('Pay at Hotel — No online hotel charge')}</strong><p>{t('Your hotel room cost is kept separate from tour checkout.')}</p></div></div>}
            {selection.hotel && (() => {
              const roomOptions = roomOptionsFor(selection.hotel);
              const optionsHaveIds = roomHasIds(roomOptions);
              return <label className="room-picker">{t(optionsHaveIds ? 'Available room' : 'Room preference')}
                <select value={optionsHaveIds ? selection.roomId : selection.roomType} onChange={(event) => setSelection({
                  ...selection,
                  roomId: optionsHaveIds ? event.target.value : '',
                  roomType: optionsHaveIds ? '' : event.target.value,
                })}>
                  <option value="">{t('Choose a room')}</option>
                  {roomOptions.map((room, index) => <option key={roomId(room) || roomLabel(room, index)} value={optionsHaveIds ? roomId(room) : roomLabel(room, index)}>{t(roomLabel(room, index))}</option>)}
                </select>
              </label>;
            })()}
            <div className="form-grid booking-fields">
              <label>{t('Check-in')}<input type="date" min={new Date().toISOString().slice(0, 10)} value={selection.checkIn} onChange={(e) => setSelection({ ...selection, checkIn: e.target.value })} /></label>
              <label>{t('Check-out')}<input type="date" min={selection.checkIn || new Date().toISOString().slice(0, 10)} value={selection.checkOut} onChange={(e) => setSelection({ ...selection, checkOut: e.target.value })} /></label>
              <label>{t('Pickup location')}<input value={selection.pickupLocation} onChange={(e) => setSelection({ ...selection, pickupLocation: e.target.value })} placeholder={t('Hotel, airport, or landmark')} /></label>
              <label>{t('Pickup time')}<input type="time" value={selection.pickupTime} onChange={(e) => setSelection({ ...selection, pickupTime: e.target.value })} /></label>
            </div>
          </>}
          {step === 1 && <><div className="wizard-title"><span className="eyebrow">{t('02 — YOUR GUIDE')}</span><h2>{t('Meet your local.')}</h2><p>{t('Choose someone who’ll make Gondar feel like your own.')}</p></div><div className="wizard-guide-list">{catalog.guides.map((guide) => <button type="button" key={guide.id || guide.name} className={`wizard-guide ${selection.guide?.id === guide.id ? 'selected' : ''}`} onClick={() => setSelection({ ...selection, guide })}>
            <img src={guide.image || guide.photo_url || demoGuides[0].image} alt="" /><div><strong>{displayName(guide)} {guide.verified !== false && <span className="verified">✓ {t('Verified')}</span>}</strong><p>{Array.isArray(guide.languages) ? guide.languages.map((language) => t(language)).join(' · ') : t(guide.languages || 'English · Amharic')}</p><span className="guide-rating">★ {guide.rating || '4.9'} · {t('Local expert')}</span></div><strong className="wizard-rate">{money(guide.price_per_tour ?? guide.pricePerTour ?? guide.price_per_day ?? guide.pricePerDay)}<small> / {t('tour')}</small></strong><span className="select-radio">{selection.guide?.id === guide.id ? '✓' : ''}</span>
          </button>)}</div></>}
          {step === 2 && <><div className="wizard-title"><span className="eyebrow">{t('03 — YOUR ITINERARY')}</span><h2>{t('What speaks to you?')}</h2><p>{t('Pick the places you’d love to explore. Your guide will take it from there.')}</p></div><div className="wizard-attractions">{catalog.attractions.map((place) => {
            const chosen = selection.attractions.some((item) => item.id === place.id);
            return <button type="button" key={place.id || place.name} onClick={() => toggleAttraction(place)} className={`wizard-place ${chosen ? 'selected' : ''}`}><img src={place.image || place.photo_url || demoAttractions[0].image} alt="" /><span className="wizard-place-copy"><strong>{t(displayName(place))}</strong><small>{t(place.description || 'A must-see Gondar landmark.')}</small><b>{money(place.entrance_fee ?? place.entranceFee)} <small>{t('entry')}</small></b></span><span className="check-square">{chosen ? '✓' : '+'}</span></button>;
          })}</div></>}
          {step === 3 && <><div className="wizard-title"><span className="eyebrow">{t('04 — YOUR PLAN')}</span><h2>{t('Looks like a good trip.')}</h2><p>{t('One last look before we make it yours.')}</p></div><div className="confirm-summary">
            <div><span className="summary-icon">⌂</span><div><small>{t('YOUR STAY · PAY AT HOTEL')}</small><strong>{displayName(selection.hotel)}</strong><p>{t(selectedRoomLabel(selection.hotel, selection))} · {selection.checkIn} → {selection.checkOut} · {days} {t(days === 1 ? 'night' : 'nights')}</p></div></div>
            <div><span className="summary-icon">✳</span><div><small>{t('YOUR LOCAL GUIDE')}</small><strong>{displayName(selection.guide)}</strong><p>{t('Pickup at')} {selection.pickupLocation}, {selection.pickupTime}</p></div></div>
            <div><span className="summary-icon">⌖</span><div><small>{t('ON YOUR ITINERARY')}</small><strong>{selection.attractions.map((place) => t(displayName(place))).join(', ')}</strong></div></div>
          </div></>}
          <div className="wizard-actions">{step > 0 && <button className="button button-outline" type="button" onClick={() => { setError(''); setStep((current) => current - 1); }}>← {t('Back')}</button>}
            {step < 3 ? <button className="button button-primary" type="button" onClick={continueStep}>{t('Continue')} <span>→</span></button> : <SubmitButton busy={busy} className="button button-primary" onClick={confirmBooking}>{t('Confirm my trip')} <span>↗</span></SubmitButton>}</div>
        </section>
        <aside className="wizard-aside">{step > 0 && <div className="mini-stay"><img src={selection.hotel?.image || demoHotels[0].image} alt="" /><div><small>{t('YOUR STAY · PAY AT HOTEL')}</small><strong>{selection.hotel ? displayName(selection.hotel) : t('Choose your stay')}</strong><span>{selection.checkIn ? `${selection.checkIn} → ${selection.checkOut || t('choose check-out')}` : t('Dates to be selected')}</span></div></div>}
          <PriceBreakdown guide={selection.guide} attractions={selection.attractions} />
          <p className="aside-assurance">🔒 {t('Your hotel room is never charged through TOURGO.')}</p>
        </aside>
      </div>}
    </div>
  </main>;
}

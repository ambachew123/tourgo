import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, DEMO_MODE, listFrom } from '../services/api';
import { demoAttractions, demoGuides, demoHotels, displayName, money, readDemoList } from '../data/demo';
import { Notice } from '../components/UI';
import { useLanguage } from '../context/LanguageContext';

function HotelCard({ hotel }) {
  const { t } = useLanguage();
  const image = hotel.image || hotel.photo_url || hotel.photo || demoHotels[0].image;
  return <article className="hotel-card">
    <div className="hotel-image" style={{ backgroundImage: `url("${image}")` }}>
      <span className="image-tag">{t(hotel.tag || 'GONDAR STAY')}</span><span className="rating">★ {hotel.rating || '4.8'}</span>
    </div>
    <div className="hotel-info"><div className="hotel-location">⌖ {t(hotel.location || hotel.address || 'Gondar, Ethiopia')}</div><h3>{displayName(hotel)}</h3>
      <div className="hotel-meta"><span><strong>{money(hotel.price_per_night ?? hotel.pricePerNight)}</strong> / {t('night')}</span><span>{hotel.available_rooms ?? hotel.availableRooms ?? '—'} {t('rooms left')}</span></div>
    </div>
  </article>;
}

function GuideCard({ guide, index }) {
  const { t } = useLanguage();
  const image = guide.image || guide.photo_url || demoGuides[index % demoGuides.length].image;
  const languages = Array.isArray(guide.languages) ? guide.languages.map((language) => t(language)).join(' · ') : t(guide.languages || 'English · Amharic');
  return <article className="guide-card">
    <div className="guide-avatar-wrap"><img src={image} alt={displayName(guide)} className="guide-avatar" /><span className="online-dot" /></div>
    <div className="guide-copy"><div className="guide-name-row"><h3>{displayName(guide)}</h3>{guide.verified !== false && <span className="verified">✓ {t('Verified')}</span>}</div>
      <p>{languages}</p><div className="guide-meta"><span>★ {guide.rating || '4.9'} <small>({guide.reviews || '40+'})</small></span><strong>{money(guide.price_per_tour ?? guide.pricePerTour ?? guide.price_per_day ?? guide.pricePerDay)}<small> / {t('tour')}</small></strong></div>
    </div>
  </article>;
}

function AttractionCard({ place, index }) {
  const { t } = useLanguage();
  const image = place.image || place.photo_url || demoAttractions[index % demoAttractions.length].image;
  return <article className="attraction-card"><div className="attraction-image" style={{ backgroundImage: `url("${image}")` }}><span className="attraction-number">0{index + 1}</span></div>
    <div className="attraction-copy"><div><h3>{displayName(place)}</h3><p>{t(place.description || 'Discover the stories and heritage of this unforgettable place.')}</p></div><span className="attraction-fee">{money(place.entrance_fee ?? place.entranceFee)} <small>{t('entry')}</small></span></div>
  </article>;
}

export default function HomePage() {
  const { t } = useLanguage();
  const [catalog, setCatalog] = useState({ hotels: demoHotels, guides: demoGuides, attractions: demoAttractions });
  const [catalogError, setCatalogError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    if (DEMO_MODE) {
      try {
        setCatalog({
          hotels: readDemoList('hotels', demoHotels),
          guides: readDemoList('guides', demoGuides),
          attractions: readDemoList('attractions', demoAttractions),
        });
        setCatalogError(t('Demo preview: sample listings and any changes are stored in this browser.'));
      } catch (readError) {
        setCatalogError(readError.message);
      }
      setLoading(false);
      return () => { alive = false; };
    }
    const resources = [
      ['hotels', '/api/hotels', demoHotels],
      ['guides', '/api/guides', demoGuides],
      ['attractions', '/api/attractions', demoAttractions],
    ];
    Promise.all(resources.map(async ([key, path, fallback]) => {
      try { return { key, value: listFrom(await api.get(path), key), error: '' }; }
      catch (requestError) { return { key, value: fallback, error: requestError.message }; }
    })).then((results) => {
      if (!alive) return;
      setCatalog(Object.fromEntries(results.map(({ key, value }) => [key, value])));
      const unavailable = results.filter(({ error }) => error).map(({ key }) => key);
      if (unavailable.length) setCatalogError(`Showing preview ${unavailable.join(', ')} listings because live catalog data could not be loaded.`);
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  return <main>
    <section className="hero">
      <div className="hero-backdrop" />
      <div className="hero-content">
        <span className="hero-kicker"><span /> {t('THE ROYAL CITY IS CALLING')}</span>
        <h1>{t('Find your way')}<br />{t('to')} <em>{t('Gondar.')}</em></h1>
        <p>{t('Stay somewhere special. Meet a local who knows every story. Make the kind of memories that stay with you.')}</p>
        <div className="hero-actions"><Link to="/booking" className="button button-light">{t('Plan your Gondar trip')} <span>↗</span></Link><a href="#stays" className="hero-explore">{t('Explore stays')} <span>↓</span></a></div>
        <div className="hero-footnote"><div className="avatar-stack"><span>M</span><span>S</span><span>A</span></div><span><strong>{t('Local knowledge,')}</strong> {t('always included.')}</span></div>
      </div>
      <div className="hero-caption"><div className="hero-caption-meta"><span>12°36′N 37°28′E</span><span>{t('GONDAR, ETHIOPIA')}</span></div><a className="hero-photo-credit" href="https://commons.wikimedia.org/wiki/File:Fasilides_Palace_01.jpg" target="_blank" rel="noreferrer">Photo: Bernard Gagnon · CC BY-SA 3.0</a></div>
      <div className="hero-stamp">{t('A PLACE')}<br />{t('LIKE NO')}<br />{t('OTHER')} <span>✳</span></div>
    </section>
    <section className="trust-strip"><span>{t('YOUR TRIP, THOUGHTFULLY PLANNED')}</span><div><b>01</b> {t('Stay first, explore next')}</div><div><b>02</b> {t('Local guides, always')}</div><div><b>03</b> {t('Pay at the hotel')}</div></section>
    <div className="content-shell">
      {catalogError && <Notice kind="info">{catalogError}</Notice>}
      <section className="content-section" id="stays">
        <div className="section-heading"><div><span className="eyebrow">{t('A GOOD PLACE TO LAND')}</span><h2>{t('Stay a little longer.')}</h2><p>{t('Find your perfect base in the heart of Gondar.')}</p></div><a href="#guides" className="section-link">{t('Meet your guide')} <span>↗</span></a></div>
        {loading ? <div className="skeleton-grid">{[1, 2, 3].map((n) => <div className="skeleton-card" key={n} />)}</div> :
          <div className="hotel-grid">{catalog.hotels.slice(0, 3).map((hotel, index) => <HotelCard key={hotel.id || hotel.name || index} hotel={hotel} />)}</div>}
        <div className="hotel-payment-note"><span>✦</span><div><strong>{t('Pay at the hotel. That’s it.')}</strong><p>{t('Your room is booked directly with your stay. No online hotel charge through TOURGO.')}</p></div><span className="note-arrow">↗</span></div>
      </section>
      <section className="guide-band" id="guides"><div className="guide-band-heading"><span className="eyebrow">{t('THE PEOPLE WHO KNOW')}</span><h2>{t('Good stories.')}<br /><em>{t('Better company.')}</em></h2><p>{t('Our local guides don’t just show you around. They make you feel at home.')}</p><Link to="/booking" className="button button-dark">{t('Find your guide')} <span>↗</span></Link><div className="guide-band-mark">✳</div></div>
        <div className="guide-list">{catalog.guides.slice(0, 3).map((guide, index) => <GuideCard key={guide.id || guide.name || index} guide={guide} index={index} />)}<div className="guide-list-footer"><span>{t('Locally rooted. Personally recommended.')}</span><span>{t('GONDAR, ETHIOPIA')} ↗</span></div></div>
      </section>
      <section className="content-section places-section" id="places">
        <div className="section-heading"><div><span className="eyebrow">{t('A CITY WITH STORIES')}</span><h2>{t('Take the scenic route.')}</h2><p>{t('From royal castles to quiet corners. Start wherever feels right.')}</p></div><span className="places-count">01 — 0{catalog.attractions.length}</span></div>
        <div className="attraction-grid">{catalog.attractions.slice(0, 3).map((place, index) => <AttractionCard key={place.id || place.name || index} place={place} index={index} />)}</div>
      </section>
      <section className="trip-cta"><div><span className="eyebrow">{t('YOUR NEXT CHAPTER')}</span><h2>{t('Gondar is calling you.')}</h2></div><div><p>{t('Pick a stay, find your person, and leave room for the unexpected.')}</p><Link to="/booking" className="button button-primary">{t('Let’s plan your trip')} <span>↗</span></Link></div><span className="cta-flower">✳</span></section>
    </div>
  </main>;
}

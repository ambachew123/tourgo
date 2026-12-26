import { useLanguage } from '../context/LanguageContext';
import { money } from '../data/demo';

export function tripDays(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 1;
  const start = new Date(`${checkIn}T00:00:00`);
  const end = new Date(`${checkOut}T00:00:00`);
  const days = Math.ceil((end - start) / 86400000);
  return Number.isFinite(days) && days > 0 ? days : 1;
}

export default function PriceBreakdown({ guide, attractions = [] }) {
  const { t } = useLanguage();
  const guideRate = Number(guide?.price_per_tour ?? guide?.pricePerTour ?? guide?.price_per_day ?? guide?.pricePerDay ?? 0);
  const entranceTotal = attractions.reduce((sum, place) => sum + Number(place.entrance_fee ?? place.entranceFee ?? 0), 0);
  const total = guideRate + entranceTotal;

  return (
    <section className="price-card">
      <div className="price-card-heading">
        <div><span className="eyebrow">{t('YOUR CHECKOUT')}</span><h3>{t('Tour & guide total')}</h3></div>
        <span className="secure-icon">✓</span>
      </div>
      <div className="price-line"><span>{t('Local guide · 1 tour')}</span><strong>{money(guideRate)}</strong></div>
      {attractions.map((place) => (
        <div className="price-line" key={place.id || place.name}>
          <span>{t(place.name)} · {t('Entrance fee')}</span><strong>{money(place.entrance_fee ?? place.entranceFee)}</strong>
        </div>
      ))}
      <div className="price-total"><span>{t('Total to confirm')}</span><strong>{total.toLocaleString()} <small>ETB</small></strong></div>
      <div className="hotel-exclusion"><span>🏨</span><p><strong>{t('Hotel is separate')}</strong><br />{t('Pay your room directly at the hotel. No online hotel charge.')}</p></div>
    </section>
  );
}

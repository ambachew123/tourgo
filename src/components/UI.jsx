import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export function Notice({ kind = 'error', children }) {
  const { t } = useLanguage();
  if (!children) return null;
  return <div className={`notice notice-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{typeof children === 'string' ? t(children) : children}</div>;
}

export function Spinner({ label = 'Loading your experience...' }) {
  const { t } = useLanguage();
  return <div className="loading-state"><span className="spinner" /><span>{t(label)}</span></div>;
}

export function EmptyState({ title, text, action }) {
  const { t } = useLanguage();
  return <div className="empty-state"><span className="empty-icon">✦</span><h3>{t(title)}</h3><p>{t(text)}</p>{action}</div>;
}

export function PageHeading({ eyebrow, title, text, action }) {
  const { t } = useLanguage();
  return <div className="page-heading"><div><span className="eyebrow">{t(eyebrow)}</span><h1>{t(title)}</h1>{text && <p>{t(text)}</p>}</div>{action}</div>;
}

export function SubmitButton({ busy, children, className = 'button button-primary', ...props }) {
  const { t } = useLanguage();
  return <button className={className} disabled={busy || props.disabled} {...props}>{busy ? <><span className="button-spinner" /> {t('Working...')}</> : typeof children === 'string' ? t(children) : children}</button>;
}

export function TextLink({ to, children }) {
  return <Link to={to} className="text-link">{children}</Link>;
}

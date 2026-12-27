import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Notice, SubmitButton } from '../components/UI';
import { useLanguage } from '../context/LanguageContext';

const SUCCESS_MESSAGE = 'Your email address has been validated. Password reset functionality will be available soon.';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess(false);

    const normalizedEmail = email.trim();
    if (!normalizedEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setEmail(normalizedEmail);
    setIsSubmitting(true);
    await new Promise((resolve) => window.setTimeout(resolve, 250));
    setIsSubmitting(false);
    setSuccess(true);
  };

  const updateEmail = (event) => {
    setEmail(event.target.value);
    setError('');
    setSuccess(false);
  };

  return (
    <main className="auth-layout">
      <div className="auth-image forgot-password-image">
        <div className="auth-image-shade" />
        <div className="auth-image-copy">
          <span className="eyebrow">{t('THE ROYAL CITY AWAITS')}</span>
          <h2>{t('Come for the')}<br />{t('castles. Stay for')}<br /><em>{t('the stories.')}</em></h2>
          <span>{t('GONDAR · AMHARA REGION')}</span>
        </div>
      </div>
      <div className="auth-form-wrap">
        <div className="auth-form-inner">
          <span className="eyebrow">{t('ACCOUNT SUPPORT')}</span>
          <h1>{t('Forgot Your Password?')}</h1>
          <p className="auth-intro">{t("Enter your registered email address and we'll help you reset your password.")}</p>
          <form onSubmit={submit} className="auth-form" noValidate>
            <label>
              {t('Email address')}
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={updateEmail}
                placeholder="you@example.com"
                disabled={isSubmitting}
              />
            </label>
            {error && <Notice>{error}</Notice>}
            {success && <Notice kind="success">{SUCCESS_MESSAGE}</Notice>}
            {isSubmitting && <p className="auth-intro reset-loading" role="status">{t('Validating your email address...')}</p>}
            <SubmitButton busy={isSubmitting} className="button button-primary button-full">
              {t('Send Reset Link')}
            </SubmitButton>
          </form>
          <p className="auth-switch"><Link to="/login">{t('Back to Login')}</Link></p>
        </div>
      </div>
    </main>
  );
}

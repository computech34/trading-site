import { useState } from 'react';
import { Activity, LogIn, UserPlus, Lock, User, Phone, Mail, KeyRound, ArrowLeft } from 'lucide-react';
import { api } from '../api';

export default function AuthView({ onAuthenticated }) {
  const [mode, setMode] = useState('LOGIN'); // 'LOGIN' | 'REGISTER' | 'FORGOT'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [resetStep, setResetStep] = useState(1); // 1 = request code, 2 = verify & set password
  const [resetCode, setResetCode] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const pwChecks = [
    { label: 'At least 8 characters', ok: password.length >= 8 },
    { label: 'At least 1 uppercase letter (A-Z)', ok: /[A-Z]/.test(password) },
    { label: 'At least 1 lowercase letter (a-z)', ok: /[a-z]/.test(password) },
    { label: 'At least 1 number (0-9)', ok: /[0-9]/.test(password) },
    { label: 'At least 1 special character (!@#$...)', ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const isStrongPassword = pwChecks.every((c) => c.ok);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    if (mode === 'FORGOT') {
      setSubmitting(true);
      try {
        if (resetStep === 1) {
          const res = await api.forgotPassword({ email });
          setInfoMsg(
            res.demo_code
              ? `${res.message} Code: ${res.demo_code}`
              : res.message
          );
          setResetStep(2);
        } else {
          if (!isStrongPassword) {
            setError('Please meet all password security requirements.');
            setSubmitting(false);
            return;
          }
          const res = await api.resetPassword({
            email,
            code: resetCode,
            new_password: password,
          });
          setInfoMsg(res.message);
          setMode('LOGIN');
          setResetStep(1);
          setResetCode('');
          setPassword('');
        }
      } catch (err) {
        setError(err.message || 'Password reset failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'REGISTER' && !isStrongPassword) {
      setError('Please meet all password security requirements.');
      return;
    }
    setSubmitting(true);
    try {
      const res =
        mode === 'LOGIN'
          ? await api.login({ username, password })
          : await api.register({
              full_name: fullName,
              email,
              username,
              phone,
              password,
              role: 'user',
            });
      onAuthenticated(res.account);
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div className="brand" style={{ justifyContent: 'center', fontSize: '1.45rem' }}>
            <div className="brand-badge">
              <Activity size={20} />
            </div>
            <span>
              Chart<span style={{ color: 'var(--green)' }}>ovia</span>
            </span>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', margin: '8px 0 0' }}>
            {mode === 'LOGIN'
              ? 'Sign in to access your KSh trading account'
              : mode === 'REGISTER'
              ? 'Create your Chartovia trading account'
              : 'Reset your forgotten password via email'}
          </p>
        </div>

        {mode !== 'FORGOT' && (
          <div className="dir-switch" style={{ marginBottom: 16 }}>
            <button
              type="button"
              className={`dir-btn buy ${mode === 'LOGIN' ? 'active' : ''}`}
              onClick={() => {
                setMode('LOGIN');
                setError('');
                setInfoMsg('');
              }}
            >
              <LogIn size={15} />
              Sign In
            </button>
            <button
              type="button"
              className={`dir-btn buy ${mode === 'REGISTER' ? 'active' : ''}`}
              onClick={() => {
                setMode('REGISTER');
                setError('');
                setInfoMsg('');
              }}
            >
              <UserPlus size={15} />
              Register
            </button>
          </div>
        )}

        {infoMsg && (
          <div
            style={{
              background: 'var(--green-bg)',
              border: '1px solid var(--green)',
              color: 'var(--green)',
              padding: '9px 12px',
              borderRadius: 8,
              fontSize: '0.82rem',
              marginBottom: 12,
            }}
          >
            {infoMsg}
          </div>
        )}

        {error && (
          <div
            style={{
              background: 'var(--red-bg)',
              border: '1px solid var(--red)',
              color: 'var(--red)',
              padding: '9px 12px',
              borderRadius: 8,
              fontSize: '0.82rem',
              marginBottom: 12,
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mode === 'FORGOT' ? (
            <>
              <div>
                <label className="field-label">
                  <Mail size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                  Registered Email Address
                </label>
                <input
                  className="dark-input"
                  type="email"
                  placeholder="you@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={resetStep === 2}
                  required
                />
              </div>

              {resetStep === 2 && (
                <>
                  <div>
                    <label className="field-label">
                      <KeyRound size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      6-Digit Reset Code
                    </label>
                    <input
                      className="dark-input mono"
                      placeholder="123456"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label">
                      <Lock size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      New Password
                    </label>
                    <input
                      className="dark-input"
                      type="password"
                      placeholder="Strong password (e.g. Chartovia@2026)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <div
                      style={{
                        marginTop: 8,
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                        fontSize: '0.74rem',
                      }}
                    >
                      {pwChecks.map((c) => (
                        <div
                          key={c.label}
                          style={{
                            color: c.ok ? 'var(--green)' : 'var(--text-secondary)',
                            fontWeight: c.ok ? 600 : 400,
                          }}
                        >
                          {c.ok ? '✓' : '○'} {c.label}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                className="btn btn-buy"
                style={{ width: '100%', padding: 12, marginTop: 4 }}
                disabled={submitting}
              >
                {submitting
                  ? 'Please wait...'
                  : resetStep === 1
                  ? 'Send Reset Code'
                  : 'Reset Password'}
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ width: '100%', fontSize: '0.82rem' }}
                onClick={() => {
                  setMode('LOGIN');
                  setResetStep(1);
                  setError('');
                }}
              >
                <ArrowLeft size={14} />
                Back to Sign In
              </button>
            </>
          ) : (
            <>
              {mode === 'REGISTER' && (
                <>
                  <div>
                    <label className="field-label">Full Name</label>
                    <input
                      className="dark-input"
                      placeholder="e.g. Alex Kamau"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label">
                      <Mail size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      Email Address
                    </label>
                    <input
                      className="dark-input"
                      type="email"
                      placeholder="you@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="field-label">
                      <Phone size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      Phone Number (M-Pesa)
                    </label>
                    <input
                      className="dark-input"
                      placeholder="07XX XXX XXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              <div>
                <label className="field-label">
                  <User size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                  {mode === 'LOGIN' ? 'Email, Username or Phone' : 'Username'}
                </label>
                <input
                  className="dark-input"
                  placeholder={mode === 'LOGIN' ? 'email, username, or phone' : 'choose_username'}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="field-label">
                  <Lock size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                  Password
                </label>
                <input
                  className="dark-input"
                  type="password"
                  placeholder={mode === 'REGISTER' ? 'Strong password (e.g. Chartovia@2026)' : '••••••'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                {mode === 'REGISTER' && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      fontSize: '0.74rem',
                    }}
                  >
                    {pwChecks.map((c) => (
                      <div
                        key={c.label}
                        style={{
                          color: c.ok ? 'var(--green)' : 'var(--text-secondary)',
                          fontWeight: c.ok ? 600 : 400,
                        }}
                      >
                        {c.ok ? '✓' : '○'} {c.label}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="btn btn-buy"
                style={{ width: '100%', padding: 12, marginTop: 4 }}
                disabled={submitting}
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'LOGIN'
                  ? 'Sign In'
                  : 'Create Account'}
              </button>

              {mode === 'LOGIN' && (
                <div style={{ textAlign: 'center', marginTop: 4 }}>
                  <button
                    type="button"
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      textDecoration: 'underline',
                    }}
                    onClick={() => {
                      setMode('FORGOT');
                      setResetStep(1);
                      setError('');
                      setInfoMsg('');
                      setPassword('');
                    }}
                  >
                    Forgot Password?
                  </button>
                </div>
              )}
            </>
          )}
        </form>
      </div>
    </div>
  );
}

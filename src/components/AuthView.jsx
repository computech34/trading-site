import { useState } from 'react';
import { Activity, LogIn, UserPlus, Lock, User, Phone } from 'lucide-react';
import { api } from '../api';

export default function AuthView({ onAuthenticated }) {
  const [mode, setMode] = useState('LOGIN'); // 'LOGIN' | 'REGISTER'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('user');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res =
        mode === 'LOGIN'
          ? await api.login({ username, password })
          : await api.register({
              full_name: fullName,
              username,
              phone,
              password,
              role,
            });
      onAuthenticated(res.account);
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoUser) {
    setMode('LOGIN');
    setUsername(demoUser);
    setPassword('123456');
    setError('');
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
              Promax <span style={{ color: 'var(--green)' }}>FX</span>
            </span>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', margin: '8px 0 0' }}>
            {mode === 'LOGIN'
              ? 'Sign in to access your KSh trading account'
              : 'Create your ProMaxFX trading account'}
          </p>
        </div>

        <div className="dir-switch" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={`dir-btn buy ${mode === 'LOGIN' ? 'active' : ''}`}
            onClick={() => {
              setMode('LOGIN');
              setError('');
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
            }}
          >
            <UserPlus size={15} />
            Register
          </button>
        </div>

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
              <div>
                <label className="field-label">Account Role</label>
                <select
                  className="dark-input"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="user">Trader (Standard User)</option>
                  <option value="marketer">Marketer (Affiliate Partner)</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="field-label">
              <User size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              {mode === 'LOGIN' ? 'Username or Phone' : 'Username'}
            </label>
            <input
              className="dark-input"
              placeholder={mode === 'LOGIN' ? 'trader.ke or 0712345678' : 'choose_username'}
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
              placeholder="••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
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
              ? 'Sign In to Terminal'
              : 'Create Account'}
          </button>
        </form>

        {mode === 'LOGIN' && (
          <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: 8 }}>
              Quick Demo Logins (password: <code>123456</code>):
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="chip-btn"
                style={{ padding: '6px 10px' }}
                onClick={() => fillDemo('trader.ke')}
              >
                User: trader.ke
              </button>
              <button
                type="button"
                className="chip-btn"
                style={{ padding: '6px 10px' }}
                onClick={() => fillDemo('dennis.mkt')}
              >
                Marketer: dennis.mkt
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

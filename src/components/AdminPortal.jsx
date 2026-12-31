import { useState } from 'react';
import { ShieldCheck, Lock, Mail, LogOut, ArrowLeft } from 'lucide-react';
import { api, isAdminEmail } from '../api';
import AdminView from './AdminView';

export default function AdminPortal({ onExitToSite, onNotify }) {
  const [adminAccount, setAdminAccount] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleAdminLogin(e) {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (!isAdminEmail(cleanEmail)) {
      setError('Access denied: only enrolled admin emails can sign in here.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.login({ username: cleanEmail, password });
      if (!isAdminEmail(res.account?.email)) {
        throw new Error('Access denied: authorized admin emails only.');
      }
      setAdminAccount(res.account);
      onNotify(`Admin signed in: ${res.account.email}`, 'success');
    } catch (err) {
      setError(err.message || 'Invalid admin credentials.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleAdminLogout() {
    api.logout();
    setAdminAccount(null);
    setPassword('');
  }

  if (!adminAccount) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <div
              className="brand-badge"
              style={{
                margin: '0 auto 12px',
                width: 44,
                height: 44,
                background: 'linear-gradient(135deg, #2979ff, #1d4ed8)',
                boxShadow: '0 0 18px rgba(41, 121, 255, 0.4)',
              }}
            >
              <ShieldCheck size={22} />
            </div>
            <h2 style={{ margin: '0 0 6px' }}>Admin Portal Login</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', margin: 0 }}>
              Restricted to authorized administrator emails only
            </p>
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

          <form
            onSubmit={handleAdminLogin}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div>
              <label className="field-label">
                <Mail size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                Admin Email
              </label>
              <input
                className="dark-input"
                type="email"
                placeholder="admin@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
              className="btn btn-primary"
              style={{ width: '100%', padding: 12, marginTop: 4 }}
              disabled={submitting}
            >
              {submitting ? 'Verifying...' : 'Sign In to Admin Panel'}
            </button>
          </form>

          <div style={{ marginTop: 16, textAlign: 'center' }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: '100%', fontSize: '0.82rem' }}
              onClick={onExitToSite}
            >
              <ArrowLeft size={14} />
              Back to User Trading Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div
            className="brand-badge"
            style={{ background: 'linear-gradient(135deg, #2979ff, #1d4ed8)' }}
          >
            <ShieldCheck size={19} />
          </div>
          <span>
            Chartovia <span style={{ color: 'var(--blue)' }}>Admin</span>
          </span>
        </div>

        <div className="topbar-right">
          <span className="badge badge-blue mono">{adminAccount.email}</span>
          <button
            className="btn btn-secondary"
            style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            onClick={onExitToSite}
          >
            Trading Site
          </button>
          <button
            className="theme-btn"
            onClick={handleAdminLogout}
            title="Admin Sign Out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <main className="main-content" style={{ maxWidth: 1280, margin: '0 auto', width: '100%' }}>
        <AdminView
          activeUserId={adminAccount.id}
          onUserSwitched={(u) => {
            onNotify(`Switched session to ${u.full_name}`, 'success');
            onExitToSite();
          }}
          onRefresh={() => {}}
          onNotify={onNotify}
        />
      </main>
    </div>
  );
}

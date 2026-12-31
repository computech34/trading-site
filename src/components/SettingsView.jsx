import { useState } from 'react';
import { Settings, ShieldCheck, Sun, Moon, LogOut, User, ArrowLeft } from 'lucide-react';
import { isAdminEmail, formatKsh } from '../api';
import AdminView from './AdminView';

export default function SettingsView({
  account,
  theme,
  onToggleTheme,
  onLogout,
  onRefresh,
  onNotify,
}) {
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const canAccessAdmin = isAdminEmail(account?.email);

  if (canAccessAdmin && showAdminPanel) {
    return (
      <div>
        <div style={{ marginBottom: 14 }}>
          <button
            className="btn btn-secondary"
            style={{ padding: '7px 12px', fontSize: '0.82rem' }}
            onClick={() => setShowAdminPanel(false)}
          >
            <ArrowLeft size={15} />
            Back to Settings
          </button>
        </div>
        <AdminView
          activeUserId={account?.id}
          onUserSwitched={async (u) => {
            setShowAdminPanel(false);
            onNotify(`Switched to ${u.full_name}`, 'success');
            await onRefresh();
          }}
          onRefresh={onRefresh}
          onNotify={onNotify}
        />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="panel" style={{ padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <Settings size={20} color="var(--blue)" />
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Account Settings</h2>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
          <div className="kpi-card" style={{ padding: 12 }}>
            <div className="kpi-label">
              <User size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              Full Name
            </div>
            <div style={{ fontWeight: 700, marginTop: 4 }}>{account?.full_name || '—'}</div>
          </div>
          <div className="kpi-card" style={{ padding: 12 }}>
            <div className="kpi-label">Email Address</div>
            <div className="mono" style={{ fontSize: '0.86rem', marginTop: 4 }}>
              {account?.email || 'Not set'}
            </div>
          </div>
          <div className="kpi-card" style={{ padding: 12 }}>
            <div className="kpi-label">Phone (M-Pesa)</div>
            <div className="mono" style={{ fontSize: '0.86rem', marginTop: 4 }}>
              {account?.phone || '—'}
            </div>
          </div>
          <div className="kpi-card" style={{ padding: 12 }}>
            <div className="kpi-label">Available Balance</div>
            <div className="mono up" style={{ fontWeight: 700, marginTop: 4 }}>
              {formatKsh(account?.balance)}
            </div>
          </div>
        </div>
      </div>

      <div className="panel" style={{ padding: 18 }}>
        <h3 style={{ marginTop: 0, marginBottom: 12, fontSize: '1rem' }}>Preferences &amp; Session</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button className="btn btn-secondary" onClick={onToggleTheme}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
          </button>
          <button className="btn btn-sell" onClick={onLogout}>
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </div>

      {canAccessAdmin && (
        <div
          className="panel"
          style={{
            padding: 18,
            borderColor: 'rgba(41, 121, 255, 0.45)',
            background: 'rgba(41, 121, 255, 0.06)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                <ShieldCheck size={18} color="var(--blue)" />
                Administrator Panel
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                Authorized admin session ({account?.email}). Manage joined users, balances, and roles.
              </div>
            </div>
            <button className="btn btn-primary" onClick={() => setShowAdminPanel(true)}>
              <ShieldCheck size={16} />
              Open Admin Panel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

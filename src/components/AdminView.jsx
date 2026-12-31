import { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, UserPlus, Save, ArrowRightLeft, Search } from 'lucide-react';
import { api, formatKsh } from '../api';

export default function AdminView({ activeUserId, onUserSwitched, onRefresh, onNotify }) {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [draftBalances, setDraftBalances] = useState({});
  const [draftRoles, setDraftRoles] = useState({});
  const [savingId, setSavingId] = useState(null);

  const [newUser, setNewUser] = useState({
    full_name: '',
    username: '',
    phone: '',
    role: 'user',
    balance: '1000',
  });
  const [creating, setCreating] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      const list = await api.getAdminUsers();
      setUsers(list);
      const bMap = {};
      const rMap = {};
      for (const u of list) {
        bMap[u.id] = String(u.balance);
        rMap[u.id] = u.role || 'user';
      }
      setDraftBalances(bMap);
      setDraftRoles(rMap);
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }, [onNotify]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleSaveUser(user) {
    setSavingId(user.id);
    try {
      const bal = Number(draftBalances[user.id]);
      const role = draftRoles[user.id] || user.role;
      await api.updateAdminUser(user.id, { balance: bal, role });
      onNotify(`Updated ${user.full_name} (${formatKsh(bal)}, ${role.toUpperCase()})`, 'success');
      await loadUsers();
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSavingId(null);
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setCreating(true);
    try {
      await api.createAdminUser({
        ...newUser,
        balance: Number(newUser.balance) || 0,
      });
      onNotify(`Added ${newUser.full_name} (${newUser.role})`, 'success');
      setNewUser({ full_name: '', username: '', phone: '', role: 'user', balance: '1000' });
      await loadUsers();
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setCreating(false);
    }
  }

  function handleSwitchUser(user) {
    api.switchActiveUser(user.id);
    onUserSwitched?.(user);
  }

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      u.full_name.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.phone.toLowerCase().includes(q)
    );
  });

  const totalBalances = users.reduce((s, u) => s + (Number(u.balance) || 0), 0);
  const marketersCount = users.filter((u) => u.role === 'marketer').length;
  const regularUsersCount = users.filter((u) => u.role !== 'marketer').length;

  return (
    <div>
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Joined Users</div>
          <div className="kpi-value">{users.length}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total User Balances</div>
          <div className="kpi-value up">{formatKsh(totalBalances)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Marketers (VIP Affiliate)</div>
          <div className="kpi-value" style={{ color: 'var(--gold)' }}>
            {marketersCount}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Standard Users</div>
          <div className="kpi-value" style={{ color: 'var(--blue)' }}>
            {regularUsersCount}
          </div>
        </div>
      </div>

      {/* Add / Register User */}
      <form className="panel" style={{ padding: 16, marginBottom: 16 }} onSubmit={handleCreateUser}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <UserPlus size={18} color="var(--green)" />
          <strong style={{ fontSize: '0.98rem' }}>Register New User / Marketer</strong>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 10,
            alignItems: 'end',
          }}
        >
          <div>
            <label className="field-label">Full Name</label>
            <input
              className="dark-input"
              placeholder="e.g. Samuel Njoroge"
              value={newUser.full_name}
              onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="field-label">Username</label>
            <input
              className="dark-input"
              placeholder="samuel.n"
              value={newUser.username}
              onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="field-label">Phone</label>
            <input
              className="dark-input"
              placeholder="07XX XXX XXX"
              value={newUser.phone}
              onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="field-label">Role</label>
            <select
              className="dark-input"
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
            >
              <option value="user">User (Standard)</option>
              <option value="marketer">Marketer (Enhanced Affiliate)</option>
            </select>
          </div>
          <div>
            <label className="field-label">Balance (KSh)</label>
            <input
              className="dark-input mono"
              type="number"
              min="0"
              value={newUser.balance}
              onChange={(e) => setNewUser({ ...newUser, balance: e.target.value })}
            />
          </div>
          <button type="submit" className="btn btn-buy" disabled={creating}>
            <UserPlus size={15} />
            {creating ? 'Adding...' : 'Add User'}
          </button>
        </div>
      </form>

      {/* Joined Users Management Table */}
      <section className="panel" style={{ padding: 16 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={19} color="var(--blue)" />
            <h3 style={{ margin: 0 }}>Admin User Management</h3>
          </div>
          <div style={{ position: 'relative', minWidth: 220, flex: '0 1 280px' }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-secondary)',
              }}
            />
            <input
              className="dark-input"
              style={{ paddingLeft: 32 }}
              placeholder="Search users..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
          Marketers receive boosted affiliate commission tiers (L1: 15%, L2: 8%, L3: 4%). Live market execution remains identical and fair for all roles.
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Write Balance (KSh)</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => {
                const isCurrent = u.id === activeUserId;
                return (
                  <tr key={u.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>
                        {u.full_name}{' '}
                        {isCurrent && <span className="badge badge-blue">ACTIVE</span>}
                      </div>
                      <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        @{u.username} • {u.referral_code}
                      </div>
                    </td>
                    <td className="mono">{u.phone}</td>
                    <td>
                      <select
                        className="dark-input"
                        style={{ minWidth: 120, padding: '6px 8px', fontSize: '0.82rem' }}
                        value={draftRoles[u.id] || u.role}
                        onChange={(e) =>
                          setDraftRoles((prev) => ({ ...prev, [u.id]: e.target.value }))
                        }
                      >
                        <option value="user">User</option>
                        <option value="marketer">Marketer</option>
                      </select>
                    </td>
                    <td>
                      <input
                        className="dark-input mono"
                        type="number"
                        min="0"
                        step="50"
                        style={{ width: 135, padding: '6px 8px', fontSize: '0.85rem' }}
                        value={draftBalances[u.id] ?? String(u.balance)}
                        onChange={(e) =>
                          setDraftBalances((prev) => ({ ...prev, [u.id]: e.target.value }))
                        }
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          className="btn btn-buy"
                          style={{ padding: '6px 10px', fontSize: '0.78rem' }}
                          disabled={savingId === u.id}
                          onClick={() => handleSaveUser(u)}
                        >
                          <Save size={13} />
                          {savingId === u.id ? 'Saving...' : 'Save'}
                        </button>
                        {!isCurrent && (
                          <button
                            className="btn btn-secondary"
                            style={{ padding: '6px 10px', fontSize: '0.78rem' }}
                            onClick={() => handleSwitchUser(u)}
                            title="Preview app as this user"
                          >
                            <ArrowRightLeft size={13} />
                            Use
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

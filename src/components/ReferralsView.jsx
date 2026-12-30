import { Copy, Users } from 'lucide-react';
import { formatKsh } from '../api';

export default function ReferralsView({ referralData, onNotify }) {
  const { referral_code = 'PROMAX-7821', referrals = [], tiers = [] } = referralData || {};
  const inviteLink = `${window.location.origin}/?ref=${referral_code}`;

  function copyLink() {
    navigator.clipboard.writeText(inviteLink);
    onNotify('Referral link copied to clipboard!', 'success');
  }

  return (
    <div>
      <div className="panel" style={{ padding: 20, marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div>
            <h2 style={{ margin: '0 0 6px 0' }}>3-Tier Affiliate Program</h2>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Earn multi-level KSh commissions on every trade placed by your network (L1: 10%, L2: 5%, L3: 2%).
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              className="dark-input mono"
              style={{ width: 280 }}
              readOnly
              value={inviteLink}
            />
            <button className="btn btn-primary" onClick={copyLink}>
              <Copy size={15} />
              Copy Link
            </button>
          </div>
        </div>
      </div>

      <div className="kpi-grid">
        {tiers.map((t) => (
          <div key={t.tier} className="kpi-card">
            <div className="kpi-label">
              {t.tier} — {t.label} ({t.rate}%)
            </div>
            <div className="kpi-value up">{formatKsh(t.earned)}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
              {t.count} active referrals
            </div>
          </div>
        ))}
      </div>

      <div className="panel" style={{ padding: 18 }}>
        <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Users size={18} />
          Referred Traders
        </h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Trader</th>
                <th>Phone</th>
                <th>Tier</th>
                <th>Commission</th>
                <th>Trading Volume</th>
                <th>Earned (KSh)</th>
              </tr>
            </thead>
            <tbody>
              {referrals.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 600 }}>{r.referred_name}</td>
                  <td className="mono">{r.referred_phone}</td>
                  <td>
                    <span className="badge badge-gold">{r.tier}</span>
                  </td>
                  <td>{r.commission_rate}%</td>
                  <td className="mono">{formatKsh(r.volume_ksh)}</td>
                  <td className="mono up" style={{ fontWeight: 700 }}>
                    +{formatKsh(r.earned_ksh)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

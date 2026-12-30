import { Printer, X } from 'lucide-react';
import { formatCurrency } from '../api';

export default function ReceiptModal({ transaction, onClose }) {
  if (!transaction) return null;

  const isHotspot = transaction.category === 'hotspot';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Receipt — {transaction.receipt_number}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="receipt-paper printable-receipt">
            <div className="receipt-center">
              <strong style={{ fontSize: '1.05rem' }}>QUICKNET ISP &amp; HOTSPOT</strong>
              <div>WiFi Hotspot &amp; PPPoE Billing</div>
              <div>Support: 0700 123 456</div>
            </div>

            <div className="receipt-divider" />

            <div className="receipt-row">
              <span>Receipt #:</span>
              <strong>{transaction.receipt_number}</strong>
            </div>
            <div className="receipt-row">
              <span>Date:</span>
              <span>{new Date(transaction.created_at + 'Z').toLocaleString()}</span>
            </div>
            <div className="receipt-row">
              <span>Service:</span>
              <strong>{isHotspot ? 'WiFi Hotspot' : 'PPPoE Broadband'}</strong>
            </div>
            <div className="receipt-row">
              <span>Customer:</span>
              <span>{transaction.customer_name}</span>
            </div>
            {transaction.customer_phone && (
              <div className="receipt-row">
                <span>Phone:</span>
                <span>{transaction.customer_phone}</span>
              </div>
            )}

            <div className="receipt-divider" />

            <div style={{ marginBottom: 6 }}>
              <div>
                <strong>{transaction.plan_name}</strong>
              </div>
              {transaction.reference_code && (
                <div
                  style={{
                    marginTop: 6,
                    padding: '6px 8px',
                    border: '1px dashed #64748b',
                    textAlign: 'center',
                    fontSize: '0.95rem',
                    fontWeight: 700,
                  }}
                >
                  {isHotspot ? 'VOUCHER CODE: ' : 'PPPoE USER: '}
                  {transaction.reference_code}
                </div>
              )}
            </div>

            <div className="receipt-divider" />

            <div className="receipt-row">
              <span>Subtotal</span>
              <span>{formatCurrency(transaction.subtotal)}</span>
            </div>
            {transaction.discount_amount > 0 && (
              <div className="receipt-row">
                <span>Discount</span>
                <span>-{formatCurrency(transaction.discount_amount)}</span>
              </div>
            )}
            {transaction.tax_amount > 0 && (
              <div className="receipt-row">
                <span>Tax ({transaction.tax_rate}%)</span>
                <span>{formatCurrency(transaction.tax_amount)}</span>
              </div>
            )}
            <div
              className="receipt-row"
              style={{ fontSize: '1rem', fontWeight: 700, marginTop: 6 }}
            >
              <span>TOTAL</span>
              <span>{formatCurrency(transaction.total)}</span>
            </div>

            <div className="receipt-divider" />

            <div className="receipt-row">
              <span>Method ({transaction.payment_method})</span>
              <span>{formatCurrency(transaction.amount_tendered ?? transaction.total)}</span>
            </div>
            {transaction.mpesa_code && (
              <div className="receipt-row">
                <span>M-Pesa Ref:</span>
                <strong>{transaction.mpesa_code}</strong>
              </div>
            )}
            {transaction.change_due > 0 && (
              <div className="receipt-row">
                <span>Change Due</span>
                <span>{formatCurrency(transaction.change_due)}</span>
              </div>
            )}

            <div className="receipt-divider" />
            <div className="receipt-center" style={{ marginTop: 8 }}>
              {isHotspot
                ? 'Connect to WiFi & enter voucher code on login portal.'
                : 'Thank you for choosing QuickNet Fiber & PPPoE!'}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={16} />
            Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}

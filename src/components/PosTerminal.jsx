import { useState, useMemo } from 'react';
import { Search, ShoppingCart, Plus, Minus, Trash2, CheckCircle2 } from 'lucide-react';
import { api, formatCurrency } from '../api';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export default function PosTerminal({ products, categories, onBillCompleted, onNotify }) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [discountType, setDiscountType] = useState('percent');
  const [discountValue, setDiscountValue] = useState('');
  const [taxRate, setTaxRate] = useState('8');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [amountTendered, setAmountTendered] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchesQuery =
        !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, search, selectedCategory]);

  const cartById = useMemo(() => {
    const map = new Map();
    for (const item of cart) map.set(item.product.id, item.quantity);
    return map;
  }, [cart]);

  function addToCart(product) {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          onNotify(`Only ${product.stock} in stock for ${product.name}`, 'error');
          return prev;
        }
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function updateQty(productId, delta) {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          if (nextQty > item.product.stock) {
            onNotify(`Only ${item.product.stock} in stock`, 'error');
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter(Boolean)
    );
  }

  function removeItem(productId) {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  }

  function clearBill() {
    setCart([]);
    setCustomerName('Walk-in Customer');
    setDiscountValue('');
    setAmountTendered('');
  }

  const subtotal = useMemo(
    () => round2(cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0)),
    [cart]
  );

  const discVal = Math.max(0, Number(discountValue) || 0);
  const rawDiscount =
    discountType === 'percent'
      ? round2(subtotal * (Math.min(discVal, 100) / 100))
      : round2(discVal);
  const discountAmount = Math.min(subtotal, rawDiscount);
  const taxable = round2(subtotal - discountAmount);
  const taxPct = Math.max(0, Number(taxRate) || 0);
  const taxAmount = round2(taxable * (taxPct / 100));
  const total = round2(taxable + taxAmount);

  const tenderedNum = amountTendered !== '' ? Number(amountTendered) : null;
  const changeDue =
    paymentMethod === 'Cash' && tenderedNum !== null && !Number.isNaN(tenderedNum)
      ? round2(tenderedNum - total)
      : 0;

  async function handleCheckout() {
    if (cart.length === 0) return;
    if (paymentMethod === 'Cash' && tenderedNum !== null && tenderedNum < total) {
      onNotify('Amount tendered is less than total.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const bill = await api.createBill({
        items: cart.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
        customerName: customerName.trim() || 'Walk-in Customer',
        discountType,
        discountValue: discVal,
        taxRate: taxPct,
        paymentMethod,
        amountTendered: paymentMethod === 'Cash' && tenderedNum !== null ? tenderedNum : null,
      });
      clearBill();
      onBillCompleted(bill);
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="pos-layout">
      {/* Left: Product Catalog */}
      <section className="panel pos-catalog-panel">
        <div className="search-row">
          <div className="search-box">
            <Search size={17} />
            <input
              className="search-input"
              placeholder="Search products by name or SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="category-pills">
          {['All', ...categories].map((cat) => (
            <button
              key={cat}
              className={`pill ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="cart-empty">No matching products found.</div>
        ) : (
          <div className="product-grid">
            {filteredProducts.map((product) => {
              const inCartQty = cartById.get(product.id) || 0;
              const stockClass =
                product.stock === 0
                  ? 'stock-out'
                  : product.stock <= 10
                  ? 'stock-low'
                  : 'stock-ok';

              return (
                <button
                  key={product.id}
                  className={`product-card ${inCartQty > 0 ? 'in-cart' : ''}`}
                  disabled={product.stock === 0}
                  onClick={() => addToCart(product)}
                >
                  <div className="product-card-top">
                    <span className="sku-tag">{product.sku}</span>
                    {inCartQty > 0 && <span className="cart-qty-badge">{inCartQty}</span>}
                  </div>
                  <div className="product-name">{product.name}</div>
                  <div className="product-card-bottom">
                    <span className="product-price">{formatCurrency(product.price)}</span>
                    <span className={`stock-badge ${stockClass}`}>
                      {product.stock === 0 ? 'Out' : `${product.stock} left`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Right: Active Bill / Cart */}
      <aside className="panel cart-panel">
        <div className="cart-header">
          <h2>
            <ShoppingCart size={18} />
            Current Bill
          </h2>
          {cart.length > 0 && (
            <button className="btn btn-danger-ghost" onClick={clearBill}>
              Clear
            </button>
          )}
        </div>

        <div className="cart-customer">
          <label className="field-label">Customer</label>
          <input
            className="text-input"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Walk-in Customer"
          />
        </div>

        <div className="cart-items">
          {cart.length === 0 ? (
            <div className="cart-empty">
              Click products on the left to add them to the bill.
            </div>
          ) : (
            cart.map(({ product, quantity }) => (
              <div key={product.id} className="cart-item">
                <div>
                  <div className="cart-item-title">{product.name}</div>
                  <div className="cart-item-sub">
                    {formatCurrency(product.price)} each
                  </div>
                </div>
                <div className="cart-item-controls">
                  <button
                    className="qty-btn"
                    onClick={() => updateQty(product.id, -1)}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="qty-value">{quantity}</span>
                  <button
                    className="qty-btn"
                    onClick={() => updateQty(product.id, 1)}
                    aria-label="Increase quantity"
                  >
                    <Plus size={13} />
                  </button>
                  <span className="cart-item-total">
                    {formatCurrency(product.price * quantity)}
                  </span>
                  <button
                    className="icon-btn"
                    onClick={() => removeItem(product.id)}
                    aria-label="Remove item"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="cart-footer">
          <div className="adjustments-grid">
            <div>
              <label className="field-label">Discount</label>
              <div className="input-group">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                />
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value)}
                  aria-label="Discount type"
                >
                  <option value="percent">%</option>
                  <option value="fixed">KSh</option>
                </select>
              </div>
            </div>
            <div>
              <label className="field-label">Tax Rate</label>
              <div className="input-group">
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                />
                <span className="input-group-addon" style={{ display: 'grid', placeItems: 'center' }}>
                  %
                </span>
              </div>
            </div>
          </div>

          <div className="totals-list">
            <div className="total-row">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="total-row" style={{ color: 'var(--success)' }}>
                <span>Discount</span>
                <span>-{formatCurrency(discountAmount)}</span>
              </div>
            )}
            <div className="total-row">
              <span>Tax ({taxPct}%)</span>
              <span>{formatCurrency(taxAmount)}</span>
            </div>
            <div className="total-row grand">
              <span>Total</span>
              <span>{formatCurrency(total)}</span>
            </div>
          </div>

          <label className="field-label">Payment Method</label>
          <div className="payment-methods">
            {['Cash', 'Card', 'Digital'].map((method) => (
              <button
                key={method}
                type="button"
                className={`pay-btn ${paymentMethod === method ? 'active' : ''}`}
                onClick={() => setPaymentMethod(method)}
              >
                {method}
              </button>
            ))}
          </div>

          {paymentMethod === 'Cash' && cart.length > 0 && (
            <div className="tender-row">
              <span>Cash Tendered</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder={total.toFixed(2)}
                  value={amountTendered}
                  onChange={(e) => setAmountTendered(e.target.value)}
                />
                {tenderedNum !== null && tenderedNum >= total && (
                  <strong style={{ color: 'var(--success)' }}>
                    Change: {formatCurrency(changeDue)}
                  </strong>
                )}
              </div>
            </div>
          )}

          <button
            className="btn btn-primary"
            style={{ width: '100%', padding: '12px 16px' }}
            disabled={cart.length === 0 || submitting}
            onClick={handleCheckout}
          >
            <CheckCircle2 size={18} />
            {submitting ? 'Processing...' : `Complete Bill (${formatCurrency(total)})`}
          </button>
        </div>
      </aside>
    </div>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { useCart, formatPrice } from '../lib/cart';
import { submitOrder } from '../lib/api';
import { ChevronLeft, Plus, Minus, Trash2, ShoppingBag, Check } from 'lucide-react';

export default function Cart() {
  const navigate = useNavigate();
  const { items, setQty, remove, clear, total } = useCart();
  const currency = items[0]?.currency || 'COP';
  const [form, setForm] = useState({ customer_name: '', customer_email: '', customer_phone: '', notes: '' });
  const [submitting, setSubmitting] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [err, setErr] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (items.length === 0) return;
    setSubmitting(true); setErr(null);
    try {
      const payload = {
        ...form,
        items: items.map((x) => ({ book_id: x.book_id, title: x.title, price: x.price, quantity: x.quantity })),
      };
      const res = await submitOrder(payload);
      setConfirm(res);
      clear();
    } catch (e2) {
      setErr(e2?.response?.data?.detail || 'No se pudo enviar el pedido');
    } finally { setSubmitting(false); }
  };

  if (confirm) {
    return (
      <Layout>
        <div className="max-w-xl mx-auto px-5 py-20 text-center" data-testid="order-confirmation">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 text-white" style={{ background: 'var(--c-primary)' }}>
            <Check className="h-8 w-8" />
          </div>
          <h1 className="font-serif-display text-3xl font-bold mb-3">Pedido enviado</h1>
          <p className="text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
            Tu pedido <strong>{confirm.order_id}</strong> fue recibido.
            {confirm.email_sent
              ? ' Recibirás respuesta de la librería en tu correo.'
              : ' Te contactaremos a la brevedad.'}
          </p>
          <p className="text-lg font-bold mb-8">{formatPrice(confirm.total, confirm.currency)}</p>
          <Link to="/biblioteca" className="px-5 py-3 rounded-full text-sm font-semibold text-white" style={{ background: 'var(--c-primary)' }}>
            Seguir comprando
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-5 py-10" data-testid="cart-page">
        <Link to="/biblioteca" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Biblioteca
        </Link>
        <h1 className="font-serif-display text-3xl font-bold mb-8">Carrito</h1>

        {items.length === 0 ? (
          <div className="text-center py-20 rounded-2xl border" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }} data-testid="cart-empty">
            <ShoppingBag className="h-10 w-10 mx-auto mb-3" style={{ color: 'var(--c-text-muted)' }} />
            <p style={{ color: 'var(--c-text-muted)' }}>Tu carrito está vacío.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-8">
            <ul className="md:col-span-2 space-y-3">
              {items.map((it) => (
                <li key={it.book_id} className="flex items-center gap-3 p-3 rounded-2xl bg-white border" style={{ borderColor: 'var(--c-border)' }} data-testid={`cart-item-${it.book_id}`}>
                  <div className="w-16 h-20 rounded-lg overflow-hidden flex-shrink-0" style={{ background: 'var(--c-surface)' }}>
                    {it.image && <img src={it.image} alt="" className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{it.title}</p>
                    <p className="text-sm" style={{ color: 'var(--c-text-muted)' }}>{formatPrice(it.price, it.currency)}</p>
                    <div className="flex items-center gap-1 mt-2">
                      <button onClick={() => setQty(it.book_id, it.quantity - 1)} data-testid={`qty-minus-${it.book_id}`} className="p-1 rounded-md hover:bg-black/5"><Minus className="h-3 w-3" /></button>
                      <span className="px-2 text-sm font-semibold tabular-nums min-w-[2ch] text-center">{it.quantity}</span>
                      <button onClick={() => setQty(it.book_id, it.quantity + 1)} data-testid={`qty-plus-${it.book_id}`} className="p-1 rounded-md hover:bg-black/5"><Plus className="h-3 w-3" /></button>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm whitespace-nowrap">{formatPrice(it.price * it.quantity, it.currency)}</p>
                    <button onClick={() => remove(it.book_id)} className="mt-2 p-1 rounded-md text-red-500 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </li>
              ))}
            </ul>

            <form onSubmit={onSubmit} className="p-5 rounded-2xl bg-white border space-y-3 self-start" style={{ borderColor: 'var(--c-border)' }} data-testid="checkout-form">
              <h2 className="font-serif-display text-lg font-semibold mb-2">Tus datos</h2>
              <input required value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} placeholder="Nombre completo" data-testid="checkout-name" className="w-full px-3 py-2.5 text-sm rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />
              <input required type="email" value={form.customer_email} onChange={(e) => setForm({ ...form, customer_email: e.target.value })} placeholder="Correo electrónico" data-testid="checkout-email" className="w-full px-3 py-2.5 text-sm rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />
              <input value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} placeholder="Teléfono (opcional)" data-testid="checkout-phone" className="w-full px-3 py-2.5 text-sm rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />
              <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Notas (opcional)" rows={3} data-testid="checkout-notes" className="w-full px-3 py-2.5 text-sm rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />
              <div className="border-t pt-3 mt-3 flex justify-between items-center" style={{ borderColor: 'var(--c-border)' }}>
                <span className="text-sm font-semibold">Total</span>
                <span className="font-bold text-lg" data-testid="cart-total">{formatPrice(total, currency)}</span>
              </div>
              <button type="submit" disabled={submitting} data-testid="submit-order" className="w-full px-5 py-3 rounded-full text-sm font-semibold text-white disabled:opacity-50" style={{ background: 'var(--c-primary)' }}>
                {submitting ? 'Enviando...' : 'Enviar pedido'}
              </button>
              {err && <p className="text-xs text-red-600">{err}</p>}
              <p className="text-[11px] text-center" style={{ color: 'var(--c-text-muted)' }}>
                El pedido se envía a libreriabvn@gmail.com. Confirmaremos disponibilidad y forma de pago.
              </p>
            </form>
          </div>
        )}
      </div>
    </Layout>
  );
}

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuth } from '../../lib/auth';
import { fetchOrders, updateOrderStatus } from '../../lib/api';
import { formatPrice } from '../../lib/cart';
import { ChevronLeft, Receipt, AlertCircle } from 'lucide-react';

const STATUS_LABEL = { pending: 'Pendiente', paid: 'Pagado', shipped: 'Entregado', cancelled: 'Cancelado' };

export default function AdminOrders() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  useEffect(() => {
    if (!loading && (!user || user.role !== 'admin')) navigate('/', { replace: true });
  }, [user, loading, navigate]);

  const load = () => fetchOrders().then(setOrders);
  useEffect(() => { load(); }, []);

  const changeStatus = async (id, st) => { await updateOrderStatus(id, st); load(); };

  return (
    <Layout>
      <div className="max-w-5xl mx-auto px-5 py-10" data-testid="admin-orders">
        <Link to="/dashboard/biblioteca" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Biblioteca
        </Link>
        <h1 className="font-serif-display text-3xl font-bold mb-8">Pedidos</h1>

        {orders.length === 0 && (
          <div className="text-center py-20 rounded-2xl border" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }}>
            <Receipt className="h-10 w-10 mx-auto mb-3" style={{ color: 'var(--c-text-muted)' }} />
            <p style={{ color: 'var(--c-text-muted)' }}>Aún no hay pedidos.</p>
          </div>
        )}

        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.order_id} className="p-5 rounded-2xl bg-white border" style={{ borderColor: 'var(--c-border)' }} data-testid={`order-${o.order_id}`}>
              <div className="flex items-start gap-4 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <p className="font-mono text-xs" style={{ color: 'var(--c-text-muted)' }}>{o.order_id}</p>
                    {o.email && !o.email.sent && (
                      <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-800" title={o.email.reason}>
                        <AlertCircle className="h-3 w-3" />Email no enviado
                      </span>
                    )}
                  </div>
                  <p className="font-semibold">{o.customer_name}</p>
                  <p className="text-sm" style={{ color: 'var(--c-text-muted)' }}>
                    {o.customer_email}{o.customer_phone && ` · ${o.customer_phone}`}
                  </p>
                  <p className="text-xs mt-1" style={{ color: 'var(--c-text-muted)' }}>
                    {new Date(o.created_at).toLocaleString('es')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold">{formatPrice(o.total, o.currency)}</p>
                  <select value={o.status || 'pending'} onChange={(e) => changeStatus(o.order_id, e.target.value)} className="mt-2 text-xs px-2 py-1 rounded-full border bg-white" style={{ borderColor: 'var(--c-border)' }} data-testid={`status-${o.order_id}`}>
                    {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
              </div>
              <ul className="mt-3 pt-3 border-t text-sm space-y-1" style={{ borderColor: 'var(--c-border)' }}>
                {o.items.map((it, i) => (
                  <li key={i} className="flex justify-between">
                    <span><strong>{it.quantity}x</strong> {it.title}</span>
                    <span style={{ color: 'var(--c-text-muted)' }}>{formatPrice(it.price * it.quantity, o.currency)}</span>
                  </li>
                ))}
              </ul>
              {o.notes && <p className="mt-2 text-sm italic" style={{ color: 'var(--c-text-muted)' }}>Notas: {o.notes}</p>}
            </li>
          ))}
        </ul>
      </div>
    </Layout>
  );
}

import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const CartCtx = createContext({ items: [], add: () => {}, remove: () => {}, setQty: () => {}, clear: () => {}, total: 0, count: 0 });

const KEY = 'ibrvn.cart.v1';

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
  });

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(items)); }, [items]);

  const add = useCallback((book) => {
    setItems((prev) => {
      const exist = prev.find((x) => x.book_id === book.book_id);
      if (exist) return prev.map((x) => x.book_id === book.book_id ? { ...x, quantity: Math.min(99, x.quantity + 1) } : x);
      return [...prev, { book_id: book.book_id, title: book.title, price: book.price, currency: book.currency, image: book.image, quantity: 1 }];
    });
  }, []);

  const remove = useCallback((book_id) => setItems((p) => p.filter((x) => x.book_id !== book_id)), []);
  const setQty = useCallback((book_id, q) => {
    if (q <= 0) return setItems((p) => p.filter((x) => x.book_id !== book_id));
    setItems((p) => p.map((x) => x.book_id === book_id ? { ...x, quantity: Math.min(99, q) } : x));
  }, []);
  const clear = useCallback(() => setItems([]), []);

  const total = items.reduce((s, x) => s + (x.price || 0) * x.quantity, 0);
  const count = items.reduce((s, x) => s + x.quantity, 0);

  return (
    <CartCtx.Provider value={{ items, add, remove, setQty, clear, total, count }}>
      {children}
    </CartCtx.Provider>
  );
}

export const useCart = () => useContext(CartCtx);

export const formatPrice = (n, currency = 'COP') => {
  try {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${currency} ${Math.round(n).toLocaleString('es')}`;
  }
};

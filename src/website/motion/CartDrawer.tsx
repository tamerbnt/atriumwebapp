import React, { useEffect } from 'react';
import { X, Plus, Minus, ShoppingBag, Trash2 } from 'lucide-react';
import type { WebsiteLanguage } from '../../types';
import { formatMoney, getWebsiteStrings } from '../resources/i18n';

export interface SiteCartItem {
  id: string;
  name: string;
  unitPrice: number;
  qty: number;
  category?: string;
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: SiteCartItem[];
  currency: string;
  lang: WebsiteLanguage;
  deliveryFee?: number;
  onUpdateQty: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  currency,
  lang,
  deliveryFee = 0,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}) => {
  const s = getWebsiteStrings(lang);
  const subtotal = items.reduce((acc, item) => acc + item.unitPrice * item.qty, 0);
  const total = subtotal + deliveryFee;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div
      className={`ov ${open ? 'open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-hidden={!open}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className={`md2 dr ${open ? 'open' : ''}`} style={{ padding: '24px' }}>
        <div className="flex items-center justify-between w-full pb-3 border-b border-[#E4DCD5]">
          <div className="flex items-center gap-2 font-semibold text-base">
            <ShoppingBag size={18} />
            <span>{s.cartTitle}</span>
          </div>
          <button
            type="button"
            aria-label={s.close}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 w-full overflow-y-auto space-y-3 py-2 text-start">
          {items.length === 0 ? (
            <p className="text-sm text-[#6B645E] py-8 text-center">{s.cartEmpty}</p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-3 rounded-[10px] border border-[#E4DCD5] bg-white"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm truncate text-[#14110F]">
                    {item.name}
                  </div>
                  <div className="text-xs text-[#6B645E]">
                    {formatMoney(item.unitPrice, currency, lang)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="-"
                    onClick={() => onUpdateQty(item.id, -1)}
                    className="w-7 h-7 rounded-md border border-[#E4DCD5] flex items-center justify-center hover:bg-[#FBF8F5]"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="w-6 text-center text-sm font-semibold tabular-nums">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    aria-label="+"
                    onClick={() => onUpdateQty(item.id, 1)}
                    className="w-7 h-7 rounded-md border border-[#E4DCD5] flex items-center justify-center hover:bg-[#FBF8F5]"
                  >
                    <Plus size={13} />
                  </button>
                  <button
                    type="button"
                    aria-label={s.close}
                    onClick={() => onRemoveItem(item.id)}
                    className="w-7 h-7 rounded-md flex items-center justify-center text-[#C23B3B] hover:bg-[#C23B3B]/10"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="w-full pt-3 border-t border-[#E4DCD5] space-y-2 text-sm">
            <div className="flex justify-between text-[#6B645E]">
              <span>{s.subtotal}</span>
              <span className="tabular-nums font-medium">
                {formatMoney(subtotal, currency, lang)}
              </span>
            </div>
            {deliveryFee > 0 && (
              <div className="flex justify-between text-[#6B645E]">
                <span>{s.deliveryFee}</span>
                <span className="tabular-nums font-medium">
                  {formatMoney(deliveryFee, currency, lang)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-[#14110F] pt-1">
              <span>{s.total}</span>
              <span className="tabular-nums">{formatMoney(total, currency, lang)}</span>
            </div>
            <button
              type="button"
              className="btn b1 w-full mt-2"
              onClick={onCheckout}
            >
              {s.checkout}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};

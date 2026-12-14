import React, { useState } from 'react';
import { Check, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { supabase } from './supabaseClient';
import { DELIVERY_ZONES, NEIGHBORHOODS, cleanItems, orderTotals } from './chefData.js';
import { currency, maskBrazilPhone, validBrazilPhone } from './domain.js';
import OrderBuilder from './OrderBuilder.jsx';
import './order.css';
import './publicform.css';

const EMPTY = { name: '', phone: '', street: '', number: '', complement: '', notes: '', dietary: '', items: [], neighborhood: '', deliveryFee: 0, value: 0 };

// Formulário público: o cliente abre o link, escolhe o que vai comprar e manda o pedido.
// Não precisa de conta. O pedido cai direto no sistema do chef (status "Pedido").
export default function OrderFormPublic({ workspaceId }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  const items = cleanItems(form.items);
  const totals = orderTotals(items, form.neighborhood);

  const setCartQty = (productId, qty) => {
    const next = items.map(item => item.productId === productId ? { ...item, qty } : item).filter(item => item.qty > 0);
    const t = orderTotals(next, form.neighborhood);
    setForm({ ...form, items: next, deliveryFee: t.fee, value: t.total });
    if (next.length === 0) setCartOpen(false);
  };

  const submit = async event => {
    event.preventDefault();
    if (sending) return;
    setError('');
    if (form.name.trim().length < 2) return setError('Escreva seu nome.');
    if (!validBrazilPhone(form.phone)) return setError('Escreva um WhatsApp válido, com DDD.');
    if (items.length === 0) return setError('Escolha pelo menos um item do cardápio.');
    if (form.street.trim().length < 2) return setError('Escreva a rua.');
    if (!form.number.trim()) return setError('Escreva o número.');
    if (!form.neighborhood) return setError('Escolha seu bairro de entrega.');

    setSending(true);
    try {
      const { error: rpcError } = await supabase.rpc('place_order', {
        p_workspace: workspaceId,
        p_name: form.name.trim(),
        p_phone: form.phone.trim(),
        p_neighborhood: form.neighborhood,
        p_delivery_fee: totals.fee,
        p_value: totals.total,
        p_items: items,
        p_notes: [[form.street.trim(), form.number.trim(), form.complement.trim()].filter(Boolean).join(', '), form.notes.trim() && `Obs: ${form.notes.trim()}`].filter(Boolean).join('\n'),
        p_dietary: form.dietary.trim(),
      });
      if (rpcError) throw rpcError;
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (submitError) {
      console.error('place_order failed:', submitError);
      setError('Não foi possível enviar agora. Tente de novo em instantes.');
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <div className="pf-page">
        <div className="pf-card pf-done">
          <div className="pf-done-mark"><Check size={30} strokeWidth={3} /></div>
          <h1>Pedido enviado!</h1>
          <p>Recebemos seu pedido. Vamos chamar você no WhatsApp para confirmar.</p>
          <button type="button" className="pf-secondary" onClick={() => { setForm(EMPTY); setDone(false); }}>Fazer outro pedido</button>
        </div>
      </div>
    );
  }

  return (
    <div className="pf-page">
      <form className="pf-card" onSubmit={submit} noValidate>
        <header className="pf-brand">
          <img src="/noni-logo.svg" alt="Noni · atelier gastronomique" />
          <h1>Faça seu pedido</h1>
          <p>Cardápio Noël &amp; Réveillon 26/27</p>
        </header>

        <section className="pf-step">
          <h2><b>1</b> Seus dados</h2>
          <label><span>Nome</span><input autoComplete="name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Seu nome completo" /></label>
          <label><span>WhatsApp</span><input inputMode="tel" autoComplete="tel" value={form.phone} onChange={e => setForm({ ...form, phone: maskBrazilPhone(e.target.value) })} placeholder="(21) 99999-9999" /></label>
        </section>

        <section className="pf-step">
          <h2><b>2</b> Escolha os itens</h2>
          <OrderBuilder items={form.items} neighborhood={form.neighborhood} onChange={next => setForm({ ...form, ...next })} hideNeighborhood hideSummary accordion />
        </section>

        <section className="pf-step">
          <h2><b>3</b> Entrega</h2>
          <label><span>Rua</span><input autoComplete="address-line1" value={form.street} onChange={e => setForm({ ...form, street: e.target.value })} placeholder="Nome da rua" /></label>
          <div className="pf-row">
            <label><span>Número</span><input inputMode="numeric" value={form.number} onChange={e => setForm({ ...form, number: e.target.value.replace(/\D/g, '') })} placeholder="123" /></label>
            <label><span>Complemento <em>(opcional)</em></span><input autoComplete="address-line2" value={form.complement} onChange={e => setForm({ ...form, complement: e.target.value })} placeholder="Apto, bloco" /></label>
          </div>
          <label><span>Restrições alimentares <em>(opcional)</em></span><textarea rows={2} value={form.dietary} onChange={e => setForm({ ...form, dietary: e.target.value })} placeholder="Ex.: sem glúten, alergia a camarão, vegetariano" /></label>
          <label><span>Observações <em>(opcional)</em></span><textarea rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Ex.: horário de entrega, portaria, ponto de referência" /></label>
          <label>
            <span>Bairro</span>
            <select value={form.neighborhood} onChange={e => { const t = orderTotals(items, e.target.value); setForm({ ...form, neighborhood: e.target.value, deliveryFee: t.fee, value: t.total }); }}>
              <option value="">Escolha o bairro</option>
              {DELIVERY_ZONES.map(zone => (
                <optgroup key={zone.zone} label={`${zone.zone} · frete ${currency(zone.fee)}`}>
                  {NEIGHBORHOODS.filter(n => n.zone === zone.zone).map(n => <option key={n.label} value={n.label}>{n.label}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        </section>

        {error && <div className="pf-error" role="alert">{error}</div>}

        {cartOpen && (
          <div className="pf-sheet-wrap" onClick={() => setCartOpen(false)}>
            <div className="pf-sheet" role="dialog" aria-label="Seu carrinho" onClick={e => e.stopPropagation()}>
              <div className="pf-sheet-head"><h2>Seu carrinho</h2><button type="button" aria-label="Fechar" onClick={() => setCartOpen(false)}><X size={20} /></button></div>
              <ul className="pf-cart-list">
                {items.map(item => (
                  <li key={item.productId}>
                    <div className="pf-cart-info"><strong>{item.name}</strong><small>{currency(item.price)} cada</small></div>
                    <div className="pf-cart-qty">
                      <button type="button" aria-label={`Menos ${item.name}`} onClick={() => setCartQty(item.productId, item.qty - 1)}>{item.qty === 1 ? <Trash2 size={15} /> : <Minus size={15} />}</button>
                      <b>{item.qty}</b>
                      <button type="button" aria-label={`Mais ${item.name}`} onClick={() => setCartQty(item.productId, item.qty + 1)}><Plus size={15} /></button>
                    </div>
                    <span className="pf-cart-line">{currency(item.price * item.qty)}</span>
                  </li>
                ))}
              </ul>
              <dl className="pf-cart-sum">
                <div><dt>Itens</dt><dd>{currency(totals.subtotal)}</dd></div>
                <div><dt>Frete</dt><dd>{form.neighborhood ? currency(totals.fee) : 'escolha o bairro'}</dd></div>
                <div className="total"><dt>Total</dt><dd>{currency(totals.total)}</dd></div>
              </dl>
              <button type="button" className="pf-send pf-sheet-ok" onClick={() => setCartOpen(false)}>Continuar</button>
            </div>
          </div>
        )}

        <div className="pf-bar">
          <button type="button" className="pf-cart-btn" aria-label="Abrir carrinho" disabled={!items.length} onClick={() => setCartOpen(true)}>
            <ShoppingBag size={22} />{items.length > 0 && <span>{totals.itemCount}</span>}
          </button>
          <div className="pf-bar-sum">
            <small>{items.length ? `${totals.itemCount} ${totals.itemCount === 1 ? 'item' : 'itens'}` : 'Nenhum item'}{form.neighborhood ? ` · frete ${currency(totals.fee)}` : ''}</small>
            <b>{currency(totals.total)}</b>
          </div>
          <button className="pf-send" disabled={sending}>{sending ? 'Enviando…' : 'Enviar pedido'}</button>
        </div>
      </form>
    </div>
  );
}

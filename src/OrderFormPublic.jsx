import React, { useState } from 'react';
import { Check, MessageCircle } from 'lucide-react';
import { supabase } from './supabaseClient';
import { DELIVERY_ZONES, NEIGHBORHOODS, cleanItems, orderTotals } from './chefData.js';
import { currency, validBrazilPhone } from './domain.js';
import OrderBuilder from './OrderBuilder.jsx';
import './order.css';
import './publicform.css';

const EMPTY = { name: '', phone: '', notes: '', dietary: '', items: [], neighborhood: '', deliveryFee: 0, value: 0 };

// Formulário público: o cliente abre o link, escolhe o que vai comprar e manda o pedido.
// Não precisa de conta. O pedido cai direto no sistema do chef (status "Pedido").
export default function OrderFormPublic({ workspaceId }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  const items = cleanItems(form.items);
  const totals = orderTotals(items, form.neighborhood);

  const submit = async event => {
    event.preventDefault();
    if (sending) return;
    setError('');
    if (form.name.trim().length < 2) return setError('Escreva seu nome.');
    if (!validBrazilPhone(form.phone)) return setError('Escreva um WhatsApp válido, com DDD.');
    if (items.length === 0) return setError('Escolha pelo menos um item do cardápio.');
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
        p_notes: form.notes.trim(),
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
        <header className="pf-head">
          <span className="pf-logo"><MessageCircle size={20} strokeWidth={2.4} /></span>
          <div>
            <h1>Faça seu pedido</h1>
            <p>Cardápio Noël &amp; Réveillon</p>
          </div>
        </header>

        <section className="pf-step">
          <h2><b>1</b> Seus dados</h2>
          <label><span>Nome</span><input autoComplete="name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Seu nome completo" /></label>
          <label><span>WhatsApp</span><input inputMode="tel" autoComplete="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="(21) 99999-9999" /></label>
        </section>

        <section className="pf-step">
          <h2><b>2</b> Escolha os itens</h2>
          <OrderBuilder items={form.items} neighborhood={form.neighborhood} onChange={next => setForm({ ...form, ...next })} hideNeighborhood hideSummary />
        </section>

        <section className="pf-step">
          <h2><b>3</b> Entrega</h2>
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
          <label><span>Endereço completo</span><textarea rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Rua, número, complemento" /></label>
          <label><span>Restrições alimentares <em>(opcional)</em></span><textarea rows={2} value={form.dietary} onChange={e => setForm({ ...form, dietary: e.target.value })} placeholder="Ex.: sem glúten, alergia a camarão, vegetariano" /></label>
        </section>

        {error && <div className="pf-error" role="alert">{error}</div>}

        <div className="pf-bar">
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

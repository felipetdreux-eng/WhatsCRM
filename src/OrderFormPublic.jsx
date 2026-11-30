import React, { useState } from 'react';
import { Check, MessageCircle } from 'lucide-react';
import { supabase } from './supabaseClient';
import { cleanItems, orderTotals } from './chefData.js';
import { currency, validBrazilPhone } from './domain.js';
import OrderBuilder from './OrderBuilder.jsx';
import './order.css';
import './authflow.css';

// Formulário público: o cliente abre o link, escolhe o que vai comprar e manda o pedido.
// Não precisa de conta. O pedido cai direto no sistema do chef (status "Pedido").
export default function OrderFormPublic({ workspaceId }) {
  const [form, setForm] = useState({ name: '', phone: '', notes: '', dietary: '', items: [], neighborhood: '', deliveryFee: 0, value: 0 });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  const totals = orderTotals(cleanItems(form.items), form.neighborhood);

  const submit = async event => {
    event.preventDefault();
    if (sending) return;
    setError('');
    if (form.name.trim().length < 2) return setError('Escreva seu nome.');
    if (!validBrazilPhone(form.phone)) return setError('Escreva um WhatsApp válido com DDD.');
    if (!form.neighborhood) return setError('Escolha seu bairro.');
    const items = cleanItems(form.items);
    if (items.length === 0) return setError('Escolha pelo menos um item.');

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
    } catch (submitError) {
      console.error('place_order failed:', submitError);
      setError('Não foi possível enviar seu pedido agora. Tente de novo em instantes.');
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <div className="public-form-wrap">
        <div className="public-form-card public-form-done">
          <div className="public-done-mark"><Check size={28} /></div>
          <h1>Pedido enviado!</h1>
          <p>Recebemos seu pedido. Em breve entramos em contato pelo WhatsApp pra confirmar.</p>
          <button type="button" className="primary-button" onClick={() => { setForm({ name: '', phone: '', notes: '', dietary: '', items: [], neighborhood: '', deliveryFee: 0, value: 0 }); setDone(false); }}>Fazer outro pedido</button>
        </div>
      </div>
    );
  }

  return (
    <div className="public-form-wrap">
      <div className="public-form-card">
        <header className="public-form-head">
          <div className="auth-brand-mark"><MessageCircle size={22} strokeWidth={2.4} /></div>
          <div>
            <h1>Faça seu pedido</h1>
            <p>Escolha os itens e seu bairro. O frete entra no total.</p>
          </div>
        </header>

        <form className="public-form" onSubmit={submit}>
          <label className="order-field"><span>Seu nome</span><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Nome completo" /></label>
          <label className="order-field"><span>Seu WhatsApp</span><input inputMode="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="21999999999" /></label>

          <OrderBuilder items={form.items} neighborhood={form.neighborhood} onChange={next => setForm({ ...form, ...next })} />

          <label className="order-field"><span>Endereço e observações</span><textarea rows={3} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Rua, número, complemento e qualquer observação" /></label>

          <label className="order-field"><span>Restrições alimentares</span><textarea rows={2} value={form.dietary} onChange={e => setForm({ ...form, dietary: e.target.value })} placeholder="Ex.: sem glúten, alergia a camarão, vegetariano. Se não tiver, deixe em branco." /></label>

          {error && <div className="public-form-error" role="alert">{error}</div>}

          <div className="public-form-total">
            <span>Total com frete</span>
            <b>{currency(totals.total)}</b>
          </div>
          <button className="primary-button public-form-submit" disabled={sending}>{sending ? 'Enviando…' : 'Enviar pedido'}</button>
        </form>
      </div>
    </div>
  );
}

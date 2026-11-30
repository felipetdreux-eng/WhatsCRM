import React, { useState } from 'react';
import { Copy, LogOut, MessageCircle, Save } from 'lucide-react';
import { updateProfileName } from './backendBridge';
import './settings.css';

export default function SettingsPage({ account, onAccountChange, onLogout, demoMode = false }) {
  const [name, setName] = useState(account?.name || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const save = async event => {
    event.preventDefault();
    const clean = name.trim();
    if (clean.length < 2) { setMessage('Digite um nome com pelo menos 2 letras.'); return; }
    setSaving(true);
    setMessage('');
    try {
      if (!demoMode && account?.id) await updateProfileName(account.id, clean);
      onAccountChange({ ...account, name: clean });
      setMessage('Nome salvo.');
    } catch (error) {
      console.error(error);
      setMessage('Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving(false);
    }
  };

  const formLink = account?.activeWorkspaceId ? `${window.location.origin}/?pedido=${account.activeWorkspaceId}` : '';
  const [copied, setCopied] = useState(false);
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(formLink); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignora */ }
  };

  return (
    <main className="main-content settings-page">
      <header className="page-header"><div><h1>Configurações</h1><p>Sua conta.</p></div></header>

      {formLink && (
        <section className="detail-card" style={{ maxWidth: 480, display: 'grid', gap: 10, marginBottom: 16 }}>
          <div><strong>Link de pedido do cliente</strong><p style={{ margin: '4px 0 0', color: '#5b6675', fontSize: 14 }}>Mande esse link pro cliente. Ele escolhe o que vai comprar e o pedido cai aqui sozinho.</p></div>
          <div className="settings-link-box">{formLink}</div>
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={copyLink}><Copy size={16} /> {copied ? 'Copiado!' : 'Copiar link'}</button>
            <a className="primary-button" href={`https://wa.me/?text=${encodeURIComponent('Faça seu pedido aqui: ' + formLink)}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}><MessageCircle size={16} /> Enviar no WhatsApp</a>
          </div>
        </section>
      )}

      <form className="detail-card" onSubmit={save} style={{ maxWidth: 480, display: 'grid', gap: 12 }}>
        <label><span>Nome</span><input value={name} onChange={event => setName(event.target.value)} /></label>
        {account?.email && <label><span>E-mail</span><input value={account.email} disabled /></label>}
        {message && <div role="status">{message}</div>}
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onLogout}><LogOut size={16} /> Sair</button>
          <button className="primary-button" disabled={saving}><Save size={16} /> Salvar</button>
        </div>
      </form>
    </main>
  );
}

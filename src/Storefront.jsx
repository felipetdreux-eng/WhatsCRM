import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { supabase } from './supabaseClient';
import { DELIVERY_ZONES, NEIGHBORHOODS, PRODUCTS as BASE_PRODUCTS, cleanItems, makeOrderItem, orderTotals } from './chefData.js';
import { currency, validBrazilPhone } from './domain.js';
import { CATEGORY_PHOTOS, EXTRA_PRODUCTS, PRODUCT_PHOTOS } from './storeImages.js';

const PRODUCTS = [...BASE_PRODUCTS, ...EXTRA_PRODUCTS];
const PRODUCT_CATEGORIES = [...new Set(PRODUCTS.map(item => item.category))];
import { cutoutImage } from './cutout.js';
import './storefront.css';

const EMPTY = { name: '', phone: '', street: '', number: '', complement: '', notes: '', dietary: '', neighborhood: '' };

// Junta os tamanhos do mesmo prato num cartão só.
function buildGroups() {
  const map = new Map();
  for (const product of PRODUCTS) {
    const key = `${product.category}|${product.name}`;
    if (!map.has(key)) map.set(key, { key, category: product.category, name: product.name, variants: [] });
    map.get(key).variants.push(product);
  }
  return [...map.values()].map(group => {
    const withPhoto = group.variants.find(v => PRODUCT_PHOTOS[v.id]);
    const photo = withPhoto ? PRODUCT_PHOTOS[withPhoto.id] : { src: CATEGORY_PHOTOS[group.category], kind: 'cat' };
    return { ...group, photo };
  });
}

// Categorias na ordem do site: o que tem foto de loja vem primeiro depois das ceias.
const CATEGORY_ORDER = ['Ceias completas', 'Molhos e kits', 'Doces individuais', 'Entradas', 'Quiches', 'Saladas', 'Principais', 'Para acompanhar', 'Sobremesas', 'Chocolates'];
const CATEGORIES = CATEGORY_ORDER.filter(c => PRODUCT_CATEGORIES.includes(c));

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Produto flutuando: pote recortado (sem fundo) ou foto do prato num cartão, com sombra no chão.
function Floating({ photo, alt, big = false }) {
  const [src, setSrc] = useState(null);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    let alive = true;
    setSrc(null);
    setFallback(false);
    if (photo.kind === 'jar') {
      cutoutImage(photo.src, { jar: true })
        .then(url => alive && setSrc(url))
        .catch(() => {
          if (alive) {
            setFallback(true);
            setSrc(photo.src);
          }
        });
    } else {
      setSrc(photo.src);
    }
    return () => {
      alive = false;
    };
  }, [photo.src, photo.kind]);
  return (
    <div className={`sf-float ${photo.kind} ${big ? 'big' : ''}`}>
      <i className="sf-shadow" />
      <div className="sf-sway">
        {src && <img src={src} alt={alt} className={fallback ? 'fallback' : ''} draggable="false" />}
      </div>
    </div>
  );
}

// Inclina em 3D seguindo o dedo ou o mouse.
function Tilt({ children, className = '', max = 12 }) {
  const ref = useRef(null);
  const move = event => {
    const el = ref.current;
    if (!el || reduceMotion()) return;
    const box = el.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    el.style.setProperty('--rx', `${(-y * max).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(x * max * 1.4).toFixed(2)}deg`);
    el.style.setProperty('--tx', `${(x * 8).toFixed(1)}px`);
    el.classList.add('live');
  };
  const leave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--tx', '0px');
    el.classList.remove('live');
  };
  return (
    <div ref={ref} className={`sf-tilt ${className}`} onPointerMove={move} onPointerLeave={leave} onPointerUp={leave} onPointerCancel={leave}>
      {children}
    </div>
  );
}

function Stepper({ qty, onChange, label }) {
  return (
    <div className="sf-stepper">
      <button type="button" aria-label={`Menos ${label}`} onClick={() => onChange(qty - 1)}>{qty === 1 ? <Trash2 size={16} /> : <Minus size={16} />}</button>
      <b>{qty}</b>
      <button type="button" aria-label={`Mais ${label}`} onClick={() => onChange(qty + 1)}><Plus size={16} /></button>
    </div>
  );
}

function Card({ group, qtyOf, onAdd, onSetQty, onOpen }) {
  const [variantId, setVariantId] = useState(group.variants[0].id);
  const variant = group.variants.find(v => v.id === variantId) || group.variants[0];
  const qty = qtyOf(variant.id);
  const many = group.variants.length > 1;
  return (
    <article className="sf-card" data-reveal data-card>
      <button type="button" className="sf-card-stage" onClick={() => onOpen(group, variant.id)} aria-label={`Ver ${group.name}`}>
        <Tilt className="sf-card-tilt" max={16}><div className="sf-parallax"><Floating photo={group.photo} alt={group.name} /></div></Tilt>
      </button>
      <div className="sf-card-body">
        <h3 onClick={() => onOpen(group, variant.id)}>{group.name}</h3>
        {many ? (
          <div className="sf-chips" role="group" aria-label="Tamanho">
            {group.variants.map(v => (
              <button key={v.id} type="button" className={v.id === variant.id ? 'on' : ''} onClick={() => setVariantId(v.id)}>{v.option.replace(/ \(.*/, '').replace(/^R\$ \d+ /, '') || v.option}</button>
            ))}
          </div>
        ) : (
          <p className="sf-opt">{variant.option}</p>
        )}
        <div className="sf-price">{currency(variant.price)}</div>
        {qty > 0 ? (
          <Stepper qty={qty} label={group.name} onChange={n => onSetQty(variant, n)} />
        ) : (
          <button type="button" className="sf-add" onClick={() => onAdd(variant)}><Plus size={18} /> Adicionar</button>
        )}
      </div>
    </article>
  );
}

function Panel({ group, startId, qtyOf, onAdd, onSetQty, onClose }) {
  const [variantId, setVariantId] = useState(startId);
  const variant = group.variants.find(v => v.id === variantId) || group.variants[0];
  const qty = qtyOf(variant.id);
  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="sf-panel-wrap" onClick={onClose}>
      <aside className="sf-panel" role="dialog" aria-label={group.name} onClick={e => e.stopPropagation()}>
        <button type="button" className="sf-close" aria-label="Fechar" onClick={onClose}><X size={22} /></button>
        <Tilt className="sf-panel-stage" max={22}>
          <div className="sf-glow" />
          <Floating photo={group.photo} alt={group.name} big />
        </Tilt>
        <div className="sf-panel-body">
          <span className="sf-kicker">{group.category}</span>
          <h2>{group.name}</h2>
          {group.variants.length > 1 && (
            <div className="sf-chips big" role="group" aria-label="Tamanho">
              {group.variants.map(v => (
                <button key={v.id} type="button" className={v.id === variant.id ? 'on' : ''} onClick={() => setVariantId(v.id)}>{v.option}</button>
              ))}
            </div>
          )}
          {group.variants.length === 1 && <p className="sf-opt">{variant.option}</p>}
          {variant.note && <p className="sf-note">{variant.note}</p>}
          <div className="sf-panel-buy">
            <div className="sf-price big">{currency(variant.price)}</div>
            {qty > 0 ? (
              <Stepper qty={qty} label={group.name} onChange={n => onSetQty(variant, n)} />
            ) : (
              <button type="button" className="sf-add big" onClick={() => onAdd(variant)}><Plus size={20} /> Adicionar ao carrinho</button>
            )}
          </div>
          <button type="button" className="sf-link" onClick={onClose}>Continuar vendo o cardápio</button>
        </div>
      </aside>
    </div>
  );
}


// Seção de rolagem: uma palavra gigante atrás, o pote flutuando na frente, troca ao rolar.
const SHOW = [
  { id: 'molho-curry', word: 'CURRY', bg: '#c4802a' },
  { id: 'molho-cogumelos', word: 'COGUMELOS', bg: '#7a6676' },
  { id: 'calda-caramelo-speculoos', word: 'CARAMELO', bg: '#a4552b' },
  { id: 'molho-poivre', word: 'POIVRE', bg: '#66703f' },
];

function Scrolly({ onOpen, onAdd, qtyOf }) {
  const ref = useRef(null);
  const [state, setState] = useState({ idx: 0, t: 0 });
  useEffect(() => {
    let raf = 0;
    const frame = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const total = Math.max(1, box.height - window.innerHeight);
      const p = Math.min(0.9999, Math.max(0, -box.top / total));
      const f = p * SHOW.length;
      setState(prev => {
        const idx = Math.floor(f);
        const t = f - idx;
        return prev.idx === idx && Math.abs(prev.t - t) < 0.004 ? prev : { idx, t };
      });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    frame();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  const item = SHOW[state.idx];
  const product = PRODUCTS.find(p => p.id === item.id);
  const group = buildGroups().find(g => g.variants.some(v => v.id === item.id));
  const qty = qtyOf(item.id);
  return (
    <section className="sf-scrolly" ref={ref} style={{ '--n': SHOW.length }}>
      <div className="sf-scrolly-stage" style={{ background: item.bg }}>
        {SHOW.map((s, i) => {
          const d = i - state.idx;
          const on = d === 0;
          return (
            <div key={s.id} className={`sf-s-slide ${on ? 'on' : d < 0 ? 'past' : 'next'}`} aria-hidden={!on}>
              <div className="sf-s-word" style={{ transform: `translate3d(${on ? (state.t - 0.5) * -14 : d < 0 ? -30 : 30}vw,0,0)` }}>{s.word}</div>
              <div
                className="sf-s-jar"
                style={{ transform: on ? `translate3d(0,${(0.5 - state.t) * 5}vh,0) rotate(${(state.t - 0.5) * 16}deg) scale(${1 + Math.sin(state.t * Math.PI) * 0.05})` : undefined }}
              >
                <Floating photo={PRODUCT_PHOTOS[s.id]} alt={product?.name || ''} big />
              </div>
            </div>
          );
        })}
        <div className="sf-s-info">
          <span className="sf-kicker light">{String(state.idx + 1).padStart(2, '0')} / {String(SHOW.length).padStart(2, '0')}</span>
          <h2>{product?.name}</h2>
          <div className="sf-s-row">
            <b>{currency(product?.price || 0)}</b>
            <button type="button" className="sf-s-add" onClick={() => product && onAdd(product)}>{qty > 0 ? `No carrinho (${qty}) · +1` : 'Adicionar'}</button>
            <button type="button" className="sf-s-more" onClick={() => group && onOpen(group, item.id)}>Ver detalhes</button>
          </div>
        </div>
        <div className="sf-s-dots" aria-hidden="true">{SHOW.map((s, i) => <i key={s.id} className={i === state.idx ? 'on' : ''} />)}</div>
      </div>
    </section>
  );
}

export default function Storefront({ workspaceId }) {
  const groups = useMemo(buildGroups, []);
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [active, setActive] = useState(CATEGORIES[0]);
  const rootRef = useRef(null);

  const list = cleanItems(items);
  const totals = orderTotals(list, form.neighborhood);
  const qtyOf = id => list.find(i => i.productId === id)?.qty || 0;
  const setQty = (product, qty) => {
    setItems(prev => {
      const rest = prev.filter(i => i.productId !== product.id);
      return qty > 0 ? [...rest, { ...makeOrderItem(product, qty), _t: prev.find(i => i.productId === product.id)?._t || Date.now() }].sort((a, b) => a._t - b._t) : rest;
    });
  };
  const add = product => setQty(product, qtyOf(product.id) + 1);

  // trava a rolagem do fundo quando abre painel ou carrinho
  const locked = Boolean(open || cartOpen);
  useEffect(() => {
    document.body.style.overflow = locked ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [locked]);

  // animações de rolagem: aparecer, flutuar e destacar a categoria atual
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const calm = reduceMotion();
    const visible = new Set();
    const io = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          visible.add(entry.target);
        } else {
          visible.delete(entry.target);
        }
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    root.querySelectorAll('[data-reveal]').forEach((el, i) => {
      el.style.setProperty('--d', `${(i % 4) * 70}ms`);
      io.observe(el);
    });
    const sections = [...root.querySelectorAll('[data-cat]')];
    let raf = 0;
    const frame = () => {
      raf = 0;
      const vh = window.innerHeight;
      root.style.setProperty('--sy', String(window.scrollY));
      if (!calm) {
        visible.forEach(el => {
          const box = el.getBoundingClientRect();
          el.style.setProperty('--p', ((box.top + box.height / 2 - vh / 2) / vh).toFixed(3));
        });
      }
      let current = sections[0]?.dataset.cat;
      for (const section of sections) if (section.getBoundingClientRect().top < vh * 0.35) current = section.dataset.cat;
      if (current) setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    frame();
    return () => {
      io.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // some chips ficam fora da tela: mantém a ativa visível
  useEffect(() => {
    const chip = rootRef.current?.querySelector('.sf-cats button.on');
    chip?.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [active]);

  const goTo = cat => {
    const el = rootRef.current?.querySelector(`[data-cat="${cat}"]`);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 118, behavior: reduceMotion() ? 'auto' : 'smooth' });
  };

  const submit = async event => {
    event.preventDefault();
    if (sending) return;
    setError('');
    if (list.length === 0) return setError('Seu carrinho está vazio.');
    if (form.name.trim().length < 2) return setError('Escreva seu nome.');
    if (!validBrazilPhone(form.phone)) return setError('Escreva um WhatsApp válido, com DDD.');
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
        p_items: list,
        p_notes: [[form.street.trim(), form.number.trim(), form.complement.trim()].filter(Boolean).join(', '), form.notes.trim() && `Obs: ${form.notes.trim()}`].filter(Boolean).join('\n'),
        p_dietary: form.dietary.trim(),
      });
      if (rpcError) throw rpcError;
      setDone(true);
      setCartOpen(false);
      setCheckout(false);
      window.scrollTo({ top: 0 });
    } catch (submitError) {
      console.error('place_order failed:', submitError);
      setError('Não foi possível enviar agora. Tente de novo em instantes.');
    } finally {
      setSending(false);
    }
  };

  const heroJars = ['molho-curry', 'molho-cogumelos', 'calda-caramelo-speculoos', 'molho-poivre'].map(id => PRODUCT_PHOTOS[id]);

  if (done) {
    return (
      <div className="sf sf-donepage">
        <div className="sf-done">
          <div className="sf-done-mark"><Check size={34} strokeWidth={3} /></div>
          <img src="/noni-logo.svg" alt="Noni" className="sf-done-logo" />
          <h1>Pedido enviado!</h1>
          <p>Recebemos seu pedido. Vamos chamar você no WhatsApp para confirmar.</p>
          <button type="button" className="sf-add big" onClick={() => { setItems([]); setForm(EMPTY); setDone(false); }}>Fazer outro pedido</button>
        </div>
      </div>
    );
  }

  return (
    <div className="sf" ref={rootRef}>
      <header className="sf-top">
        <img src="/noni-logo.svg" alt="Noni · atelier gastronomique" />
        <button type="button" className="sf-cart-top" aria-label="Abrir carrinho" onClick={() => setCartOpen(true)}>
          <ShoppingBag size={22} />
          {totals.itemCount > 0 && <span>{totals.itemCount}</span>}
          <em>{totals.itemCount > 0 ? currency(totals.subtotal) : 'Carrinho'}</em>
        </button>
      </header>

      <section className="sf-hero">
        <div className="sf-hero-copy">
          <span className="sf-kicker">Noël &amp; Réveillon 26/27</span>
          <h1>Mesa posta,<br />sem pressa.</h1>
          <p>Ceias completas, molhos e doces do atelier do chef Fred Maeyer. Escolha, monte o carrinho e a gente entrega.</p>
          <button type="button" className="sf-add big" onClick={() => goTo(CATEGORIES[0])}>Ver o cardápio</button>
          <small className="sf-ship">Entrega no Rio e Niterói · frete de R$ 15 a R$ 30 por bairro</small>
        </div>
        <div className="sf-hero-stage" aria-hidden="true">
          {heroJars.map((photo, i) => (
            <div key={photo.src} className={`sf-hero-jar j${i}`}><Floating photo={photo} alt="" big /></div>
          ))}
        </div>
      </section>

      <Scrolly onOpen={(g, id) => setOpen({ group: g, id })} onAdd={add} qtyOf={qtyOf} />

      <nav className="sf-cats" aria-label="Categorias">
        {CATEGORIES.map(cat => (
          <button key={cat} type="button" className={cat === active ? 'on' : ''} onClick={() => goTo(cat)}>{cat}</button>
        ))}
      </nav>

      <main className="sf-main">
        {CATEGORIES.map(cat => (
          <section key={cat} className="sf-section" data-cat={cat}>
            <h2 data-reveal>{cat}</h2>
            <div className="sf-grid">
              {groups.filter(g => g.category === cat).map(group => (
                <Card key={group.key} group={group} qtyOf={qtyOf} onAdd={add} onSetQty={setQty} onOpen={(g, id) => setOpen({ group: g, id })} />
              ))}
            </div>
          </section>
        ))}
        <footer className="sf-foot">
          <img src="/noni-logo.svg" alt="Noni" />
          <p>Noni · Atelier Gastronomique · chef Fred Maeyer</p>
        </footer>
      </main>

      {open && <Panel group={open.group} startId={open.id} qtyOf={qtyOf} onAdd={add} onSetQty={setQty} onClose={() => setOpen(null)} />}

      {list.length > 0 && !cartOpen && !open && (
        <button type="button" className="sf-bar" onClick={() => setCartOpen(true)}>
          <span className="sf-bar-count"><ShoppingBag size={20} /><b>{totals.itemCount}</b></span>
          <span>Ver carrinho</span>
          <strong>{currency(totals.subtotal)}</strong>
        </button>
      )}

      {cartOpen && (
        <div className="sf-panel-wrap" onClick={() => setCartOpen(false)}>
          <form className="sf-panel sf-cart" onSubmit={submit} noValidate onClick={e => e.stopPropagation()}>
            <button type="button" className="sf-close" aria-label="Fechar" onClick={() => setCartOpen(false)}><X size={22} /></button>
            <h2>{checkout ? 'Seus dados' : 'Seu carrinho'}</h2>
            {list.length === 0 && <p className="sf-empty">Seu carrinho está vazio.</p>}
            {!checkout && (
              <ul className="sf-lines">
                {list.map(item => {
                  const product = PRODUCTS.find(p => p.id === item.productId);
                  return (
                    <li key={item.productId}>
                      <div><strong>{item.name}</strong><small>{currency(item.price)} cada</small></div>
                      <Stepper qty={item.qty} label={item.name} onChange={n => product && setQty(product, n)} />
                      <span>{currency(item.price * item.qty)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            {checkout && (
              <div className="sf-form">
                <label><span>Nome</span><input autoComplete="name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Seu nome completo" /></label>
                <label><span>WhatsApp</span><input inputMode="tel" autoComplete="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="(21) 99999-9999" /></label>
                <label><span>Rua</span><input autoComplete="address-line1" value={form.street} onChange={e => setForm({ ...form, street: e.target.value })} placeholder="Nome da rua" /></label>
                <div className="sf-row">
                  <label><span>Número</span><input inputMode="numeric" value={form.number} onChange={e => setForm({ ...form, number: e.target.value })} placeholder="123" /></label>
                  <label><span>Complemento <em>(opcional)</em></span><input autoComplete="address-line2" value={form.complement} onChange={e => setForm({ ...form, complement: e.target.value })} placeholder="Apto, bloco" /></label>
                </div>
                <label><span>Restrições alimentares <em>(opcional)</em></span><textarea rows={2} value={form.dietary} onChange={e => setForm({ ...form, dietary: e.target.value })} placeholder="Ex.: sem glúten, alergia a camarão" /></label>
                <label><span>Observações <em>(opcional)</em></span><textarea rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Ex.: horário, portaria, ponto de referência" /></label>
                <label>
                  <span>Bairro</span>
                  <select value={form.neighborhood} onChange={e => setForm({ ...form, neighborhood: e.target.value })}>
                    <option value="">Escolha o bairro</option>
                    {DELIVERY_ZONES.map(zone => (
                      <optgroup key={zone.zone} label={`${zone.zone} · frete ${currency(zone.fee)}`}>
                        {NEIGHBORHOODS.filter(n => n.zone === zone.zone).map(n => <option key={n.label} value={n.label}>{n.label}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <dl className="sf-sum">
              <div><dt>Itens</dt><dd>{currency(totals.subtotal)}</dd></div>
              <div><dt>Frete</dt><dd>{form.neighborhood ? currency(totals.fee) : 'escolha o bairro'}</dd></div>
              <div className="total"><dt>Total</dt><dd>{currency(totals.total)}</dd></div>
            </dl>
            {error && <div className="sf-error" role="alert">{error}</div>}
            {!checkout ? (
              <button type="button" className="sf-add big" disabled={!list.length} onClick={() => { setError(''); setCheckout(true); }}>Finalizar pedido</button>
            ) : (
              <>
                <button className="sf-add big" disabled={sending}>{sending ? 'Enviando…' : 'Enviar pedido'}</button>
                <button type="button" className="sf-link" onClick={() => setCheckout(false)}>Voltar ao carrinho</button>
              </>
            )}
          </form>
        </div>
      )}
    </div>
  );
}

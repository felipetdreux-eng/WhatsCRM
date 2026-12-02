import React, { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { supabase } from './supabaseClient';
import { DELIVERY_ZONES, NEIGHBORHOODS, PRODUCTS as BASE_PRODUCTS, cleanItems, makeOrderItem, orderTotals } from './chefData.js';
import { currency, validBrazilPhone } from './domain.js';
import { CATEGORY_PHOTOS, EXTRA_PRODUCTS, PRODUCT_PHOTOS } from './storeImages.js';
import './storefront.css';

gsap.registerPlugin(ScrollTrigger);
const Jar3D = lazy(() => import('./Jar3D.jsx'));

const PRODUCTS = [...BASE_PRODUCTS, ...EXTRA_PRODUCTS];
const EMPTY = { name: '', phone: '', street: '', number: '', complement: '', notes: '', dietary: '', neighborhood: '' };
const CATEGORY_ORDER = ['Ceias completas', 'Molhos e kits', 'Doces individuais', 'Entradas', 'Quiches', 'Saladas', 'Principais', 'Para acompanhar', 'Sobremesas', 'Chocolates'];
const CATEGORIES = CATEGORY_ORDER.filter(c => PRODUCTS.some(p => p.category === c));

// Vitrine de rolagem: fundo escuro que contrasta com o rótulo creme, palavra na cor do molho.
const SHOW = [
  { id: 'molho-curry', word: 'CURRY', bg: '#2a1b12', ink: '#e7a92c' },
  { id: 'molho-cogumelos', word: 'COGUMELOS', bg: '#221a29', ink: '#c3a3bd' },
  { id: 'molho-agridoce', word: 'AGRIDOCE', bg: '#10302d', ink: '#f06a3c' },
  { id: 'molho-poivre', word: 'POIVRE', bg: '#1f2516', ink: '#c9c77e' },
  { id: 'molho-mostarda-mel', word: 'MOSTARDA', bg: '#1b2132', ink: '#d9aa4c' },
  { id: 'molho-assados-natal', word: 'NATAL', bg: '#3a1215', ink: '#7fd497' },
  { id: 'calda-caramelo-speculoos', word: 'CARAMELO', bg: '#13272b', ink: '#e0904f' },
  { id: 'calda-chocolate-framboesas', word: 'CHOCOLATE', bg: '#7a1b31', ink: '#f6b8c4' },
];

function buildGroups() {
  const map = new Map();
  for (const product of PRODUCTS) {
    const key = `${product.category}|${product.name}`;
    if (!map.has(key)) map.set(key, { key, category: product.category, name: product.name, variants: [] });
    map.get(key).variants.push(product);
  }
  return [...map.values()].map(group => {
    const withPhoto = group.variants.find(v => PRODUCT_PHOTOS[v.id]);
    const photo = withPhoto ? { ...PRODUCT_PHOTOS[withPhoto.id], id: withPhoto.id } : { src: CATEGORY_PHOTOS[group.category], kind: 'cat' };
    return { ...group, photo };
  });
}
const GROUPS = buildGroups();
const groupOf = id => GROUPS.find(g => g.variants.some(v => v.id === id));
const calm = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const shortOption = o => o.replace(/ \(.*/, '').replace(/^R\$ \d+ /, '') || o;

function Stepper({ qty, onChange, label, small }) {
  return (
    <div className={`mx-step ${small ? 'sm' : ''}`}>
      <button type="button" aria-label={`Menos ${label}`} onClick={e => { e.stopPropagation(); onChange(qty - 1); }}>{qty === 1 ? <Trash2 size={15} /> : <Minus size={15} />}</button>
      <b>{qty}</b>
      <button type="button" aria-label={`Mais ${label}`} onClick={e => { e.stopPropagation(); onChange(qty + 1); }}><Plus size={15} /></button>
    </div>
  );
}

function Thumb({ photo, alt }) {
  if (photo.kind === 'jar') return <span className="mx-thumb jar"><img src={photo.thumb} alt={alt} loading="lazy" /></span>;
  return <span className={`mx-thumb ${photo.kind}`}><img src={photo.src} alt={alt} loading="lazy" /></span>;
}

function Card({ group, qtyOf, onAdd, onSetQty, onOpen }) {
  const [variantId, setVariantId] = useState(group.variants[0].id);
  const variant = group.variants.find(v => v.id === variantId) || group.variants[0];
  const qty = qtyOf(variant.id);
  return (
    <article className="mx-card" onClick={() => onOpen(group, variant.id)}>
      <Thumb photo={group.photo} alt={group.name} />
      <div className="mx-card-txt">
        <h3>{group.name}</h3>
        {group.variants.length > 1 ? (
          <div className="mx-chips" onClick={e => e.stopPropagation()}>
            {group.variants.map(v => (
              <button key={v.id} type="button" className={v.id === variant.id ? 'on' : ''} onClick={() => setVariantId(v.id)}>{shortOption(v.option)}</button>
            ))}
          </div>
        ) : (
          <p>{variant.option}</p>
        )}
        <div className="mx-card-buy">
          <strong>{currency(variant.price)}</strong>
          {qty > 0 ? (
            <Stepper small qty={qty} label={group.name} onChange={n => onSetQty(variant, n)} />
          ) : (
            <button type="button" className="mx-plus" aria-label={`Adicionar ${group.name}`} onClick={e => { e.stopPropagation(); onAdd(variant); }}><Plus size={18} /></button>
          )}
        </div>
      </div>
    </article>
  );
}

function Panel({ group, startId, qtyOf, onAdd, onSetQty, onClose }) {
  const [variantId, setVariantId] = useState(startId);
  const variant = group.variants.find(v => v.id === variantId) || group.variants[0];
  const qty = qtyOf(variant.id);
  const isJar = group.photo.kind === 'jar';
  const look = SHOW.find(s => s.id === group.photo.id);
  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const still = <img className={`mx-panel-img ${group.photo.kind}`} src={group.photo.src} alt={group.name} />;
  return (
    <div className="mx-veil" onClick={onClose}>
      <aside className="mx-panel" role="dialog" aria-label={group.name} onClick={e => e.stopPropagation()} data-lenis-prevent>
        <button type="button" className="mx-x" aria-label="Fechar" onClick={onClose}><X size={22} /></button>
        <div className={`mx-stage ${look ? 'dark' : ''}`} style={look ? { '--stage': look.bg, '--ink': look.ink } : undefined}>
          {look && <span className="mx-stage-word">{look.word}</span>}
          {isJar ? <Suspense fallback={still}><Jar3D id={group.photo.id} fallback={still} /></Suspense> : still}
          {isJar && <small className="mx-hint">Arraste para girar</small>}
        </div>
        <div className="mx-panel-body">
          <span className="mx-kicker">{group.category}</span>
          <h2>{group.name}</h2>
          {group.variants.length > 1 ? (
            <div className="mx-chips big">
              {group.variants.map(v => <button key={v.id} type="button" className={v.id === variant.id ? 'on' : ''} onClick={() => setVariantId(v.id)}>{v.option}</button>)}
            </div>
          ) : (
            <p className="mx-opt">{variant.option}</p>
          )}
          {variant.note && <p className="mx-note">{variant.note}</p>}
          <div className="mx-panel-buy">
            <strong>{currency(variant.price)}</strong>
            {qty > 0 ? <Stepper qty={qty} label={group.name} onChange={n => onSetQty(variant, n)} /> : <button type="button" className="mx-btn" onClick={() => onAdd(variant)}><Plus size={18} /> Adicionar ao carrinho</button>}
          </div>
        </div>
      </aside>
    </div>
  );
}

export default function Storefront({ workspaceId }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [active, setActive] = useState(CATEGORIES[0]);
  const [showIdx, setShowIdx] = useState(0);
  const rootRef = useRef(null);
  const lenisRef = useRef(null);

  const list = cleanItems(items);
  const totals = orderTotals(list, form.neighborhood);
  const qtyOf = id => list.find(i => i.productId === id)?.qty || 0;
  const setQty = (product, qty) => {
    setItems(prev => {
      const old = prev.find(i => i.productId === product.id);
      const rest = prev.filter(i => i.productId !== product.id);
      return qty > 0 ? [...rest, { ...makeOrderItem(product, qty), _t: old?._t || Date.now() }].sort((a, b) => a._t - b._t) : rest;
    });
  };
  const add = product => setQty(product, qtyOf(product.id) + 1);
  const openGroup = (group, id) => setOpen({ group, id });

  // rolagem suave (Lenis) ligada ao GSAP
  useEffect(() => {
    if (calm() || done) return undefined;
    const lenis = new Lenis({ lerp: 0.09 });
    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    const tick = time => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [done]);

  const locked = Boolean(open || cartOpen);
  useEffect(() => {
    document.documentElement.classList.toggle('mx-lock', locked);
    if (locked) lenisRef.current?.stop();
    else lenisRef.current?.start();
  }, [locked]);

  // animações
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || done) return undefined;
    const ctx = gsap.context(() => {
      if (calm()) return;
      gsap.from('.mx-hero-txt > *', { y: 40, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.08 });
      gsap.from('.mx-hero-jar', { y: 160, opacity: 0, rotation: i => [-16, 8, 18][i], duration: 1.4, ease: 'power3.out', stagger: 0.12, delay: 0.15 });
      gsap.to('.mx-hero-jar', { yPercent: i => [-16, -30, -8][i], rotation: i => [-12, 4, 14][i], ease: 'none', scrollTrigger: { trigger: '.mx-hero', start: 'top top', end: 'bottom top', scrub: true } });

      // vitrine de molhos: cena fixa; troca palavra, pote e cor conforme rola
      const stage = root.querySelector('.mx-show');
      const slides = gsap.utils.toArray('.mx-slide');
      const words = slides.map(s => s.querySelector('.mx-word'));
      const jars = slides.map(s => s.querySelector('.mx-jar'));
      gsap.set(slides.slice(1), { autoAlpha: 0 });
      gsap.set(words.slice(1), { xPercent: 70 });
      gsap.set(jars.slice(1), { yPercent: 115, rotation: 24, scale: 0.85 });
      const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: {
          trigger: stage,
          start: 'top top',
          end: () => `+=${window.innerHeight * SHOW.length * 0.85}`,
          pin: true,
          scrub: 0.8,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: self => setShowIdx(Math.min(SHOW.length - 1, Math.round(self.progress * (SHOW.length - 1)))),
        },
      });
      tl.to(jars[0], { rotation: -5, duration: 0.5, ease: 'none' }, 0).to(words[0], { xPercent: -8, duration: 0.5, ease: 'none' }, 0);
      for (let i = 1; i < SHOW.length; i++) {
        const at = i - 0.35;
        tl.to(stage, { backgroundColor: SHOW[i].bg, duration: 0.7 }, at)
          .to(words[i - 1], { xPercent: -80, autoAlpha: 0, duration: 0.7 }, at)
          .to(jars[i - 1], { yPercent: -125, rotation: -26, scale: 0.85, duration: 0.7 }, at)
          .set(slides[i], { autoAlpha: 1 }, at)
          .to(words[i], { xPercent: 0, duration: 0.7 }, at)
          .to(jars[i], { yPercent: 0, rotation: 0, scale: 1, duration: 0.7, ease: 'power3.out' }, at)
          .set(slides[i - 1], { autoAlpha: 0 }, at + 0.7)
          .to(jars[i], { rotation: -5, duration: 0.3, ease: 'none' }, at + 0.7)
          .to(words[i], { xPercent: -8, duration: 0.3, ease: 'none' }, at + 0.7);
      }

      gsap.set('.mx-card', { y: 30, opacity: 0 });
      ScrollTrigger.batch('.mx-card', { start: 'top 94%', onEnter: batch => gsap.to(batch, { y: 0, opacity: 1, duration: 0.7, ease: 'power3.out', stagger: 0.05, overwrite: true }) });
      gsap.utils.toArray('.mx-sec h2').forEach(h => gsap.from(h, { y: 30, opacity: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 92%' } }));
      gsap.utils.toArray('.mx-sec').forEach(sec => ScrollTrigger.create({ trigger: sec, start: 'top 40%', end: 'bottom 40%', onToggle: self => self.isActive && setActive(sec.dataset.cat) }));
    }, root);
    return () => ctx.revert();
  }, [done]);

  useEffect(() => {
    const chip = rootRef.current?.querySelector('.mx-cats button.on');
    const bar = chip?.parentElement;
    if (chip && bar) bar.scrollTo({ left: chip.offsetLeft - bar.clientWidth / 2 + chip.clientWidth / 2, behavior: 'smooth' });
  }, [active]);

  const goTo = cat => {
    const el = rootRef.current?.querySelector(`[data-cat="${cat}"]`);
    if (!el) return;
    if (lenisRef.current) lenisRef.current.scrollTo(el, { offset: -90, duration: 1.4 });
    else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90 });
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
      setCartOpen(false);
      setCheckout(false);
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (submitError) {
      console.error('place_order failed:', submitError);
      setError('Não foi possível enviar agora. Tente de novo em instantes.');
    } finally {
      setSending(false);
    }
  };

  const showItem = SHOW[showIdx];
  const showProduct = PRODUCTS.find(p => p.id === showItem.id);
  const heroJars = useMemo(() => ['molho-cogumelos', 'molho-curry', 'molho-agridoce'].map(id => PRODUCT_PHOTOS[id]), []);

  if (done) {
    return (
      <div className="mx mx-donepage">
        <div className="mx-done">
          <div className="mx-done-mark"><Check size={34} strokeWidth={3} /></div>
          <img src="/noni-logo.svg" alt="Noni" />
          <h1>Pedido enviado!</h1>
          <p>Recebemos seu pedido. Vamos chamar você no WhatsApp para confirmar.</p>
          <button type="button" className="mx-btn" onClick={() => { setItems([]); setForm(EMPTY); setDone(false); }}>Fazer outro pedido</button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx" ref={rootRef}>
      <header className="mx-top">
        <img src="/noni-logo.svg" alt="Noni · atelier gastronomique" />
        <button type="button" className="mx-cart-pill" onClick={() => setCartOpen(true)} aria-label="Abrir carrinho">
          <ShoppingBag size={20} />
          <span>{totals.itemCount > 0 ? currency(totals.subtotal) : 'Carrinho'}</span>
          {totals.itemCount > 0 && <b>{totals.itemCount}</b>}
        </button>
      </header>

      <section className="mx-hero">
        <div className="mx-hero-txt">
          <span className="mx-kicker">Noël &amp; Réveillon 26/27</span>
          <h1>Mesa posta,<br /><em>sem pressa.</em></h1>
          <p>Ceias, molhos frescos e doces do atelier do chef Fred Maeyer. Monte o carrinho, a gente entrega no Rio e em Niterói.</p>
          <div className="mx-hero-cta">
            <button type="button" className="mx-btn" onClick={() => goTo(CATEGORIES[0])}>Ver o cardápio</button>
            <button type="button" className="mx-ghost" onClick={() => openGroup(groupOf('molho-curry'), 'molho-curry')}>Ver pote em 3D</button>
          </div>
        </div>
        <div className="mx-hero-jars" aria-hidden="true">
          {heroJars.map((p, i) => <img key={p.src} className={`mx-hero-jar h${i}`} src={p.src} alt="" />)}
        </div>
      </section>

      <section className="mx-show" style={{ backgroundColor: SHOW[0].bg }}>
        {SHOW.map((s, i) => {
          const g = groupOf(s.id);
          return (
            <div key={s.id} className="mx-slide">
              <div className="mx-word" style={{ color: s.ink, '--len': s.word.length }}>{s.word}</div>
              <button type="button" className="mx-jar" onClick={() => openGroup(g, s.id)} aria-label={`Ver ${g?.name} em 3D`} tabIndex={i === showIdx ? 0 : -1}>
                <span className="mx-float"><img src={PRODUCT_PHOTOS[s.id].src} alt={g?.name || ''} /></span>
                <i className="mx-jar-shadow" />
              </button>
            </div>
          );
        })}
        <div className="mx-show-info">
          <span className="mx-count">{String(showIdx + 1).padStart(2, '0')} / {String(SHOW.length).padStart(2, '0')}</span>
          <h2>{showProduct?.name}</h2>
          <div className="mx-show-row">
            <strong>{currency(showProduct?.price || 0)}</strong>
            <button type="button" className="mx-btn light" onClick={() => showProduct && add(showProduct)}>{qtyOf(showItem.id) ? `No carrinho (${qtyOf(showItem.id)}) · +1` : 'Adicionar'}</button>
            <button type="button" className="mx-ghost light" onClick={() => openGroup(groupOf(showItem.id), showItem.id)}>Ver em 3D</button>
          </div>
        </div>
        <div className="mx-dots" aria-hidden="true">{SHOW.map((s, i) => <i key={s.id} className={i === showIdx ? 'on' : ''} />)}</div>
      </section>

      <nav className="mx-cats" aria-label="Categorias">
        {CATEGORIES.map(cat => <button key={cat} type="button" className={cat === active ? 'on' : ''} onClick={() => goTo(cat)}>{cat}</button>)}
      </nav>

      <main className="mx-menu">
        {CATEGORIES.map(cat => (
          <section key={cat} className="mx-sec" data-cat={cat}>
            <h2>{cat}</h2>
            <div className="mx-grid">
              {GROUPS.filter(g => g.category === cat).map(group => <Card key={group.key} group={group} qtyOf={qtyOf} onAdd={add} onSetQty={setQty} onOpen={openGroup} />)}
            </div>
          </section>
        ))}
        <footer className="mx-foot">
          <img src="/noni-logo.svg" alt="Noni" />
          <p>Noni · Atelier Gastronomique · chef Fred Maeyer</p>
        </footer>
      </main>

      {open && <Panel group={open.group} startId={open.id} qtyOf={qtyOf} onAdd={add} onSetQty={setQty} onClose={() => setOpen(null)} />}

      {list.length > 0 && !cartOpen && !open && (
        <button type="button" className="mx-bar" onClick={() => setCartOpen(true)}>
          <span className="mx-bar-ic"><ShoppingBag size={20} /><b>{totals.itemCount}</b></span>
          <span>Ver carrinho</span>
          <strong>{currency(totals.subtotal)}</strong>
        </button>
      )}

      {cartOpen && (
        <div className="mx-veil" onClick={() => setCartOpen(false)}>
          <form className="mx-panel mx-cart" onSubmit={submit} noValidate onClick={e => e.stopPropagation()} data-lenis-prevent>
            <button type="button" className="mx-x" aria-label="Fechar" onClick={() => setCartOpen(false)}><X size={22} /></button>
            <h2>{checkout ? 'Seus dados' : 'Seu carrinho'}</h2>
            {list.length === 0 && <p className="mx-opt">Seu carrinho está vazio.</p>}
            {!checkout && (
              <ul className="mx-lines">
                {list.map(item => {
                  const product = PRODUCTS.find(p => p.id === item.productId);
                  const g = product && groupOf(product.id);
                  return (
                    <li key={item.productId}>
                      {g && <Thumb photo={g.photo} alt="" />}
                      <div><strong>{item.name}</strong><small>{currency(item.price * item.qty)}</small></div>
                      <Stepper small qty={item.qty} label={item.name} onChange={n => product && setQty(product, n)} />
                    </li>
                  );
                })}
              </ul>
            )}
            {checkout && (
              <div className="mx-form">
                <label><span>Nome</span><input autoComplete="name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Seu nome completo" /></label>
                <label><span>WhatsApp</span><input inputMode="tel" autoComplete="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="(21) 99999-9999" /></label>
                <label><span>Rua</span><input autoComplete="address-line1" value={form.street} onChange={e => setForm({ ...form, street: e.target.value })} placeholder="Nome da rua" /></label>
                <div className="mx-row">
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
            <dl className="mx-sum">
              <div><dt>Itens</dt><dd>{currency(totals.subtotal)}</dd></div>
              <div><dt>Frete</dt><dd>{form.neighborhood ? currency(totals.fee) : 'escolha o bairro'}</dd></div>
              <div className="total"><dt>Total</dt><dd>{currency(totals.total)}</dd></div>
            </dl>
            {error && <div className="mx-error" role="alert">{error}</div>}
            {!checkout ? (
              <button type="button" className="mx-btn wide" disabled={!list.length} onClick={() => { setError(''); setCheckout(true); }}>Finalizar pedido</button>
            ) : (
              <>
                <button className="mx-btn wide" disabled={sending}>{sending ? 'Enviando…' : 'Enviar pedido'}</button>
                <button type="button" className="mx-link" onClick={() => setCheckout(false)}>Voltar ao carrinho</button>
              </>
            )}
          </form>
        </div>
      )}
    </div>
  );
}

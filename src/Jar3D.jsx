import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import MODELS from './jarModels.json';

// Pote 3D de verdade: corpo torneado a partir do contorno da foto, rótulo desenrolado como textura
// e tampa de cobre metálica. Flutua, segue o dedo/mouse e dá pra girar arrastando (volta sozinho pra frente).
export default function Jar3D({ id, fallback }) {
  const hostRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    const model = MODELS[id];
    if (!host || !model) {
      setFailed(true);
      return undefined;
    }
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setFailed(true);
      return undefined;
    }
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.05;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    camera.position.set(0, 0.25, 6.2);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.HemisphereLight(0xfff4ea, 0x6b4a38, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 1.3);
    key.position.set(-2.5, 3, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffd9b8, 1.1);
    rim.position.set(3, 1.5, -2);
    scene.add(rim);

    const S = 2; // altura total do pote em unidades da cena
    const bodyH = model.bodyH * S;
    const pts = [new THREE.Vector2(0.0001, 0)];
    for (const [r, y] of model.body) pts.push(new THREE.Vector2(Math.max(0.0001, r * S), y * S));
    const last = model.body[model.body.length - 1];
    pts.push(new THREE.Vector2(last[0] * S * 0.92, bodyH + 0.01));
    pts.push(new THREE.Vector2(0.0001, bodyH + 0.01));
    const bodyGeo = new THREE.LatheGeometry(pts, 128);
    const pos = bodyGeo.attributes.position;
    const uv = bodyGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setY(i, Math.min(1, Math.max(0, pos.getY(i) / bodyH)));
    uv.needsUpdate = true;
    bodyGeo.computeVertexNormals();

    const loader = new THREE.TextureLoader();
    const tex = loader.load(`/jars/${id}-tex.jpg`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.offset.set(0.5, 0);
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const bodyMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.55 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);

    const lidR = model.lid.r * S;
    const lidH = model.lid.h * S;
    const copper = new THREE.MeshPhysicalMaterial({ color: 0xb8683c, metalness: 1, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.3 });
    const lidProfile = [
      new THREE.Vector2(0.0001, 0),
      new THREE.Vector2(lidR * 0.97, 0),
      new THREE.Vector2(lidR, lidH * 0.08),
      new THREE.Vector2(lidR, lidH * 0.86),
      new THREE.Vector2(lidR * 0.985, lidH * 0.97),
      new THREE.Vector2(lidR * 0.93, lidH),
      new THREE.Vector2(lidR * 0.9, lidH * 0.96),
      new THREE.Vector2(0.0001, lidH * 0.96),
    ];
    const lid = new THREE.Mesh(new THREE.LatheGeometry(lidProfile, 128), copper);
    lid.position.y = bodyH - 0.005;

    const jar = new THREE.Group();
    jar.add(body, lid);
    jar.position.y = -S / 2;
    const spin = new THREE.Group();
    spin.add(jar);
    scene.add(spin);

    // sombra de contato macia
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(40,20,10,0.55)');
    grad.addColorStop(1, 'rgba(40,20,10,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1, 0.35, 1);
    shadow.position.y = -S / 2 - 0.22;
    scene.add(shadow);

    const resize = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = w / h < 0.75 ? 7.4 : 6.2;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    // interação: mouse/dedo inclina; arrastar gira; solta e volta suave
    const state = { tx: 0, ty: 0, drag: 0, vel: 0, down: false, lastX: 0 };
    const onMove = e => {
      const box = host.getBoundingClientRect();
      state.tx = ((e.clientX - box.left) / box.width - 0.5) * 0.5;
      state.ty = ((e.clientY - box.top) / box.height - 0.5) * 0.25;
      if (state.down) {
        const dx = e.clientX - state.lastX;
        state.lastX = e.clientX;
        state.drag += dx * 0.012;
        state.vel = dx * 0.012;
      }
    };
    const onDown = e => {
      state.down = true;
      state.lastX = e.clientX;
      host.setPointerCapture?.(e.pointerId);
    };
    const onUp = () => {
      state.down = false;
    };
    const onLeave = () => {
      state.tx = 0;
      state.ty = 0;
    };
    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerdown', onDown);
    host.addEventListener('pointerup', onUp);
    host.addEventListener('pointercancel', onUp);
    host.addEventListener('pointerleave', onLeave);

    const clock = new THREE.Clock();
    let raf = 0;
    let rotY = -1.4;
    let rotX = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const t = clock.getElapsedTime();
      const intro = Math.min(1, t / 1.2);
      const ease = 1 - Math.pow(1 - intro, 3);
      if (!state.down) {
        state.drag += state.vel;
        state.vel *= 0.92;
        state.drag *= 0.94; // volta pra frente
      }
      const idle = calm ? 0 : Math.sin(t * 0.6) * 0.22;
      const target = idle + state.tx + state.drag;
      rotY += (target - rotY) * (intro < 1 ? 0.06 : 0.08);
      rotX += (state.ty - rotX) * 0.08;
      spin.rotation.y = rotY;
      spin.rotation.x = rotX;
      spin.rotation.z = calm ? 0 : Math.sin(t * 0.9) * 0.03;
      const bob = calm ? 0 : Math.sin(t * 1.4) * 0.07;
      spin.position.y = bob + (1 - ease) * -0.6;
      spin.scale.setScalar(0.86 + 0.14 * ease);
      shadow.material.opacity = 0.9 - bob * 2.5;
      shadow.scale.set(1 - bob * 0.8, 0.35 - bob * 0.3, 1);
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('pointerup', onUp);
      host.removeEventListener('pointercancel', onUp);
      host.removeEventListener('pointerleave', onLeave);
      scene.traverse(o => {
        o.geometry?.dispose?.();
        if (o.material) {
          o.material.map?.dispose?.();
          o.material.dispose?.();
        }
      });
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [id]);

  if (failed) return fallback || null;
  return <div ref={hostRef} className="mx-3d" aria-label="Pote em 3D, arraste para girar" />;
}

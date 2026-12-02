// Recorta o fundo de fotos de pote (fundo liso/degradê rosado) direto no navegador.
// Cresce a partir das bordas: um pixel entra no fundo se for parecido com o vizinho que já é fundo
// (aguenta degradê) e não se afastar muito da cor média dos cantos. Depois suaviza a borda.
const cache = new Map();

export function cutoutImage(url, { step = 11, far = 95, max = 640, jar = false } = {}) {
  const key = `${url}|${jar}`;
  if (cache.has(key)) return cache.get(key);
  const job = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * scale);
        const h = Math.round(img.naturalHeight * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h);
        const px = data.data;
        const corners = [0, w - 1, (h - 1) * w, h * w - 1].map(i => i * 4);
        const avg = [0, 1, 2].map(c => corners.reduce((s, i) => s + px[i + c], 0) / 4);
        const dist = (i, r, g, b) => Math.abs(px[i] - r) + Math.abs(px[i + 1] - g) + Math.abs(px[i + 2] - b);
        const bg = new Uint8Array(w * h);
        const stack = [];
        const push = p => {
          if (!bg[p]) {
            bg[p] = 1;
            stack.push(p);
          }
        };
        for (let x = 0; x < w; x++) {
          for (const p of [x, (h - 1) * w + x]) if (dist(p * 4, ...avg) < far) push(p);
        }
        for (let y = 0; y < h; y++) {
          for (const p of [y * w, y * w + w - 1]) if (dist(p * 4, ...avg) < far) push(p);
        }
        while (stack.length) {
          const p = stack.pop();
          const x = p % w;
          const y = (p - x) / w;
          const i = p * 4;
          const r = px[i];
          const g = px[i + 1];
          const b = px[i + 2];
          const around = [];
          if (x > 0) around.push(p - 1);
          if (x < w - 1) around.push(p + 1);
          if (y > 0) around.push(p - w);
          if (y < h - 1) around.push(p + w);
          for (const q of around) {
            if (bg[q]) continue;
            const j = q * 4;
            if (dist(j, r, g, b) < step && dist(j, ...avg) < far) {
              bg[q] = 1;
              stack.push(q);
            }
          }
        }
        // pote: a sombra projetada no chão fica fora da largura da tampa, então corta tudo fora dela
        if (jar) {
          let top = -1;
          for (let p = 0; p < w * h && top < 0; p++) if (!bg[p]) top = Math.floor(p / w);
          if (top >= 0) {
            let lo = w;
            let hi = 0;
            const span = h - top;
            for (let y = top + Math.round(span * 0.12); y < top + Math.round(span * 0.55); y++) {
              for (let x = 0; x < w; x++) {
                if (!bg[y * w + x]) {
                  if (x < lo) lo = x;
                  if (x > hi) hi = x;
                }
              }
            }
            const pad = Math.round((hi - lo) * 0.03);
            for (let y = 0; y < h; y++) {
              for (let x = 0; x < w; x++) {
                if (x < lo - pad || x > hi + pad) bg[y * w + x] = 1;
              }
            }
          }
        }
        // alfa 0 no fundo; suaviza a borda com uma passada de média 3x3
        const alpha = new Float32Array(w * h);
        for (let p = 0; p < w * h; p++) alpha[p] = bg[p] ? 0 : 1;
        const soft = new Float32Array(w * h);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            let sum = 0;
            let n = 0;
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                const xx = x + dx;
                const yy = y + dy;
                if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
                sum += alpha[yy * w + xx];
                n++;
              }
            }
            soft[y * w + x] = sum / n;
          }
        }
        for (let p = 0; p < w * h; p++) {
          const a = soft[p];
          px[p * 4 + 3] = a < 0.5 ? 0 : a > 0.95 ? 255 : Math.round(((a - 0.5) / 0.45) * 255);
        }
        ctx.putImageData(data, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch (error) {
        reject(error);
      }
    };
    img.onerror = () => reject(new Error('imagem não carregou'));
    img.src = url;
  });
  cache.set(key, job);
  job.catch(() => cache.delete(key));
  return job;
}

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
        // pote: o rótulo creme some no fundo claro e a sombra do chão vem junto.
        // O pote é simétrico em volta da tampa, então espelha o contorno da ESQUERDA (que é nítido).
        if (jar) {
          const xmin = new Int32Array(h).fill(-1);
          let top = -1;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              if (!bg[y * w + x]) {
                xmin[y] = x;
                break;
              }
            }
            if (top < 0 && xmin[y] >= 0) top = y;
          }
          if (top >= 0) {
            let lo = w;
            let hi = 0;
            const lidRows = Math.max(3, Math.round((h - top) * 0.05));
            for (let y = top; y < top + lidRows; y++) {
              for (let x = 0; x < w; x++) {
                if (!bg[y * w + x]) {
                  if (x < lo) lo = x;
                  if (x > hi) hi = x;
                }
              }
            }
            const cx = (lo + hi) / 2;
            let hwMax = 0;
            for (let y = top; y < h; y++) if (xmin[y] >= 0) hwMax = Math.max(hwMax, cx - xmin[y]);
            let bottom = top;
            for (let y = top; y < h; y++) if (xmin[y] >= 0 && cx - xmin[y] >= hwMax * 0.7) bottom = y;
            // corpo do pote: largura constante (mediana), assim linhas "vazadas" não abrem buracos
            const wide = [];
            let firstBody = -1;
            let lastBody = -1;
            for (let y = top; y <= bottom; y++) {
              if (xmin[y] >= 0 && cx - xmin[y] >= hwMax * 0.85) {
                wide.push(cx - xmin[y]);
                if (firstBody < 0) firstBody = y;
                lastBody = y;
              }
            }
            wide.sort((p, q) => p - q);
            const hwBody = wide.length ? wide[Math.floor(wide.length / 2)] : hwMax;
            let prev = 0;
            for (let y = 0; y < h; y++) {
              let hw = -1;
              if (y >= top && y <= bottom) {
                if (y >= firstBody && y <= lastBody) hw = hwBody;
                else {
                  hw = xmin[y] >= 0 ? Math.min(hwBody, Math.max(0, cx - xmin[y])) : prev;
                  prev = hw;
                }
              }
              for (let x = 0; x < w; x++) bg[y * w + x] = hw >= 0 && Math.abs(x - cx) <= hw ? 0 : 1;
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
        // corta as margens transparentes para o pote ocupar o espaço todo
        let x0 = w;
        let y0 = h;
        let x1 = 0;
        let y1 = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (px[(y * w + x) * 4 + 3] > 20) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
          }
        }
        if (x1 <= x0 || y1 <= y0) return resolve(canvas.toDataURL('image/png'));
        const pad = 6;
        const cx0 = Math.max(0, x0 - pad);
        const cy0 = Math.max(0, y0 - pad);
        const cw = Math.min(w, x1 + pad) - cx0;
        const ch = Math.min(h, y1 + pad) - cy0;
        const out = document.createElement('canvas');
        out.width = cw;
        out.height = ch;
        out.getContext('2d').drawImage(canvas, cx0, cy0, cw, ch, 0, 0, cw, ch);
        return resolve(out.toDataURL('image/png'));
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

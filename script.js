(function () {
  const form = document.getElementById('actividad-form');
  const puntajeEl = document.getElementById('puntaje');
  const btnEvaluar = document.getElementById('btn-evaluar');
  const btnDescargar = document.getElementById('btn-descargar');
  const btnReiniciar = document.getElementById('btn-reiniciar');
  const progressBar = document.getElementById('progress-bar');
  const progressText = document.getElementById('progress-text');

  // Drag & Drop for match (Relacionar)
  const draggables = Array.from(document.querySelectorAll('.draggable'));
  const dropzones = Array.from(document.querySelectorAll('.dropzone'));

  draggables.forEach((el) => {
    el.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', el.dataset.key);
      requestAnimationFrame(() => el.classList.add('dragging'));
    });
    el.addEventListener('dragend', () => el.classList.remove('dragging'));
  });

  dropzones.forEach((zone) => {
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      const draggedKey = getDraggedKey();
      if (!draggedKey) return;
      zone.classList.toggle('accept', zone.dataset.accept === draggedKey);
      zone.classList.toggle('reject', zone.dataset.accept !== draggedKey);
    });
    zone.addEventListener('dragleave', () => {
      zone.classList.remove('accept', 'reject');
    });
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      const key = e.dataTransfer.getData('text/plain');
      zone.classList.remove('accept', 'reject');
      const dragged = document.querySelector(`.draggable[data-key="${key}"]`);
      if (!dragged) return;
      // Only allow one draggable per dropzone
      const existing = zone.querySelector('.draggable');
      if (existing) existing.remove();
      zone.appendChild(dragged);
    });
  });

  function getDraggedKey() {
    const dragging = document.querySelector('.draggable.dragging');
    return dragging ? dragging.dataset.key : null;
  }

  // Sortable (Ordenar)
  // Eliminado: lógica de ordenar (reemplazada por actividad de selección sencilla)

  // Evaluación y puntaje
  btnEvaluar?.addEventListener('click', evaluar);
  btnDescargar?.addEventListener('click', descargarResultados);
  btnReiniciar?.addEventListener('click', () => {
    // Restore initial positions for match
    const left = document.querySelector('.match-left');
    if (left) {
      const keys = ['sensor', 'actuador', 'microcontrolador', 'puente-h'];
      keys.forEach((k) => {
        const el = document.querySelector(`.draggable[data-key="${k}"]`);
        if (el) left.appendChild(el);
      });
    }
    // Nada que restaurar de ordenar (actividad sustituida)
    // Restaurar bloques extra a la columna izquierda
    const leftBlocks = document.querySelectorAll('.match-left');
    const rightBlocks = document.querySelectorAll('.match-right');
    // Solo afecta a la actividad extra si existe una segunda pareja de columnas
    if (leftBlocks.length > 1 && rightBlocks.length > 1) {
      const leftExtra = leftBlocks[1];
      const rightExtra = rightBlocks[1];
      const keys = ['bloq-sensores', 'bloq-control', 'bloq-actuadores', 'bloq-alimentacion'];
      keys.forEach((k) => {
        const el = document.querySelector(`.draggable[data-key="${k}"]`);
        if (el) leftExtra.appendChild(el);
      });
      rightExtra.querySelectorAll('.draggable').forEach((el) => leftExtra.appendChild(el));
    }

    // Restaurar mini-actividad de circuito básico
    if (leftBlocks.length > 2 && rightBlocks.length > 2) {
      const leftCircuit = leftBlocks[2];
      const rightCircuit = rightBlocks[2];
      const ckeys = ['c-bateria', 'c-interruptor', 'c-resistencia', 'c-led'];
      ckeys.forEach((k) => {
        const el = document.querySelector(`.draggable[data-key="${k}"]`);
        if (el) leftCircuit.appendChild(el);
      });
      rightCircuit.querySelectorAll('.draggable').forEach((el) => leftCircuit.appendChild(el));
    }
    // Clear feedback
    form.querySelectorAll('.feedback').forEach((f) => { f.textContent = ''; f.className = 'feedback'; });
    puntajeEl.textContent = 'Sin evaluar';
    puntajeEl.removeAttribute('data-detalles');
    updateProgress();
  });

  // Toggle styles for sensor selection image cards
  const sensorGrid = document.getElementById('sensores-grid');
  if (sensorGrid) {
    sensorGrid.querySelectorAll('label.img-option').forEach((opt) => {
      const input = opt.querySelector('input[type="checkbox"]');
      const sync = () => { opt.classList.toggle('selected', input.checked); updateProgress(); };
      opt.addEventListener('click', (e) => {
        if (e.target !== input) { input.checked = !input.checked; }
        sync();
      });
      input.addEventListener('change', sync);
      sync();
    });
  }

  function updateProgress() {
    if (!progressBar) return;
    // Simple completion estimation: count answered inputs
    const total = 3 /*vf*/ + 1 /*case choice*/ + 1 /*case text*/ + 6 /*checkboxes*/;
    let done = 0;
    // V/F answered
    ['vf1','vf2','vf3'].forEach((n) => { if (document.querySelector(`input[name="${n}"]:checked`)) done++; });
    // Case choice
    if (document.querySelector('input[name="case1"]:checked')) done++;
    // Case text min length
    if ((document.getElementById('case-just')?.value || '').trim().length >= 10) done++;
    // Sensor checkboxes selected at least one
    done += Array.from(document.querySelectorAll('#sensores-grid input[type="checkbox"]')).filter(i => i.checked).length > 0 ? 1 : 0;
    const pct = Math.max(0, Math.min(100, Math.round((done / total) * 100)));
    progressBar.style.width = pct + '%';
    if (progressText) {
      let msg = '¡Vamos!';
      if (pct >= 90) msg = '¡Casi listo!';
      else if (pct >= 70) msg = '¡Muy bien!';
      else if (pct >= 40) msg = 'Buen avance';
      progressText.textContent = `Progreso: ${pct}% · ${msg}`;
    }
  }

  // Observe inputs to update progress
  document.addEventListener('change', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) updateProgress();
  });
  document.addEventListener('input', (e) => {
    if (e.target instanceof HTMLTextAreaElement) updateProgress();
  });

  function evaluar() {
    let puntaje = 0;
    const detalles = [];

    // V/F (6 puntos totales: 3 ítems x 2 puntos)
    const vfResp = {
      vf1: 'V', // serie interrumpe
      vf2: 'F', // ultrasónico no mide temperatura
      vf3: 'V', // actuadores convierten señales
    };
    Object.entries(vfResp).forEach(([name, correcta]) => {
      const sel = form.querySelector(`input[name="${name}"]:checked`);
      const fieldset = form.querySelector(`input[name="${name}"]`)?.closest('fieldset');
      const out = fieldset?.querySelector('.feedback');
      if (sel && sel.value === correcta) {
        puntaje += 2;
        if (out) { out.textContent = 'Correcto'; out.className = 'feedback ok'; }
        detalles.push(`V/F ${name}: correcto`);
      } else {
        if (out) { out.textContent = `Incorrecto. Respuesta: ${correcta}`; out.className = 'feedback bad'; }
        detalles.push(`V/F ${name}: incorrecto`);
      }
    });

    // Eliminada actividad de opción múltiple (ajuste a 30 puntos)

    // Relacionar (10 puntos totales: 2.5 c/u, redondeo hacia abajo)
    const matchOut = document.querySelector('#match-title')?.closest('section')?.querySelector('output.feedback');
    let matchCorrectos = 0;
    dropzones.forEach((z) => {
      const inside = z.querySelector('.draggable');
      const ok = inside && inside.dataset.key === z.dataset.accept;
      if (ok) matchCorrectos += 1;
    });
    const matchPts = Math.floor((matchCorrectos / 4) * 10);
    puntaje += matchPts; // 0..10
    if (matchOut) {
      matchOut.textContent = `Aciertos: ${matchCorrectos}/4 (=${matchPts} pts)`;
      matchOut.className = matchCorrectos === 4 ? 'feedback ok' : 'feedback';
    }
    detalles.push(`Relacionar: ${matchCorrectos}/4 → ${matchPts} pts`);

    // Selección de sensores (checkbox) — 8 puntos total (todo o nada)
    const sOk = {
      s4_ultra: true,
      s4_ir: true,
      s4_ldr: true,
      s4_res: false,
      s4_trans: false,
      s4_motor: false,
    };
    const sSection = document.querySelector('#sensores-title')?.closest('section');
    const sOut = sSection?.querySelector('output.feedback');
    const keys = Object.keys(sOk);
    let allCorrect = true;
    keys.forEach((k) => {
      const checked = form.querySelector(`input[name="${k}"]`)?.checked || false;
      if (sOk[k] !== checked) allCorrect = false;
    });
    if (allCorrect) {
      puntaje += 8;
      if (sOut) { sOut.textContent = 'Selección correcta'; sOut.className = 'feedback ok'; }
    } else {
      if (sOut) { sOut.textContent = 'Revisa: sensores = ultrasónico, IR reflectivo, LDR'; sOut.className = 'feedback bad'; }
    }
    detalles.push(`Sensores: ${allCorrect ? 'correcto' : 'incorrecto'}`);

    // Caso de sensores (6 puntos: elección 4 + justificación 2)
    const caseSel = form.querySelector('input[name="case1"]:checked');
    const caseOut = document.querySelector('#case-title')?.closest('section')?.querySelector('output.feedback');
    const just = document.getElementById('case-just');
    let casoPts = 0;
    if (caseSel?.value === 'b') casoPts += 4; // elección correcta
    const justOk = (just?.value || '').trim().split(/\s+/).length >= 20; // al menos ~20 palabras
    if (justOk) casoPts += 2;
    puntaje += casoPts; // 0-3
    if (caseOut) {
      caseOut.textContent = `Puntos en caso: ${casoPts}/6`;
      caseOut.className = casoPts === 6 ? 'feedback ok' : 'feedback';
    }
    detalles.push(`Caso: ${casoPts}/6`);

    const totalMax = 34;
    puntajeEl.textContent = `Tu puntaje: ${puntaje} / ${totalMax}`;
    puntajeEl.dataset.detalles = detalles.join('\n');

    // Puntuación para la actividad extra de bloques (2 puntos si perfecto)
    const extraSection = document.querySelector('#bloques-title')?.closest('section');
    const extraOut = extraSection?.querySelector('output.feedback');
    if (extraOut) {
      const z = extraSection.querySelectorAll('.match-right .dropzone');
      let ok = 0;
      z.forEach((zone) => {
        const inside = zone.querySelector('.draggable');
        if (inside && inside.dataset.key === zone.dataset.accept) ok += 1;
      });
      if (ok === 4) { puntaje += 2; }
      extraOut.textContent = ok === 4 ? 'Diagrama correcto (+2 pts)' : `Colocados correctamente: ${ok}/4`;
      extraOut.className = ok === 4 ? 'feedback ok' : 'feedback';
    }

    // Puntuación para mini-actividad de circuito (2 puntos si perfecto)
    const circSection = document.querySelector('#circuito-title')?.closest('section');
    const circOut = circSection?.querySelector('output.feedback');
    if (circOut) {
      const zc = circSection.querySelectorAll('.match-right .dropzone');
      let okc = 0;
      zc.forEach((zone) => {
        const inside = zone.querySelector('.draggable');
        if (inside && inside.dataset.key === zone.dataset.accept) okc += 1;
      });
      if (okc === 4) { puntaje += 2; }
      circOut.textContent = okc === 4 ? 'Circuito en orden correcto (+2 pts)' : `Correctos: ${okc}/4`;
      circOut.className = okc === 4 ? 'feedback ok' : 'feedback';
    }

    // Celebración si puntaje perfecto
    if (puntaje === 30) launchConfetti();
  }

  function launchConfetti() {
    const existing = document.getElementById('confetti-canvas');
    if (existing) existing.remove();
    const canvas = document.createElement('canvas');
    canvas.id = 'confetti-canvas';
    canvas.style.position = 'fixed';
    canvas.style.inset = '0';
    canvas.style.pointerEvents = 'none';
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const colors = ['#22c55e','#0ea5e9','#f59e0b','#ef4444','#a78bfa'];
    const particles = Array.from({ length: 160 }).map(() => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 40,
      vx: (Math.random() - 0.5) * 4,
      vy: Math.random() * 3 + 2,
      size: Math.random() * 6 + 3,
      color: colors[(Math.random() * colors.length) | 0],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.2,
      shape: Math.random() < 0.5 ? 'rect' : 'circle',
    }));
    const start = performance.now();
    function frame(t) {
      const elapsed = t - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.05;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'rect') {
          ctx.fillRect(-p.size/2, -p.size/2, p.size, p.size);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size/2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
      if (elapsed < 1400) {
        requestAnimationFrame(frame);
      } else {
        canvas.remove();
      }
    }
    requestAnimationFrame(frame);
    window.addEventListener('resize', () => {
      const c = document.getElementById('confetti-canvas');
      if (!c) return;
      c.width = window.innerWidth; c.height = window.innerHeight;
    }, { once: true });
  }

  function descargarResultados() {
    const nombre = 'resultados_robotica_logica.txt';
    const detalles = document.getElementById('puntaje').dataset.detalles || '';
    const contenido = [
      'Actividad: Electrónica y Robótica - Pensamiento lógico',
      `Fecha: ${new Date().toLocaleString()}`,
      document.getElementById('puntaje').textContent || '',
      '',
      'Detalles:',
      detalles
    ].join('\n');
    const blob = new Blob([contenido], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    a.click();
    URL.revokeObjectURL(url);
  }
})();



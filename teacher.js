'use strict';

const $ = id => document.getElementById(id);
const sharedPinDigest = '1cf4dc637e1c6252cfa4860d134a46fabd120c5277e17c77712519cb693a9703';
const setKey = 'exetasis-teacher-sets';
let item, bank = [], selected = [], sets = {}, loadId = 0, presented = 0, printing = false, replacing;
try {
  sets = JSON.parse(localStorage.getItem(setKey) || '{}') || {};
} catch {}

$('teacher-pin-form').onsubmit = async event => {
  event.preventDefault();
  const field = $('teacher-pin');
  if (!/^\d{6}$/.test(field.value)) return;
  const button = event.currentTarget.querySelector('button');
  if (button.disabled) return;
  button.disabled = true;
  $('teacher-pin-status').textContent = '';
  try {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('exetasis-teacher:' + field.value));
    const pin = Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('');
    if (pin !== sharedPinDigest) {
      $('teacher-pin-status').textContent = 'Λάθος PIN. Δοκίμασε ξανά.';
      field.select();
      return;
    }
    field.value = '';
    $('teacher-lock').hidden = true;
    $('teacher-builder').hidden = false;
    $('teacher-pack').focus();
    loadPack();
  } catch {
    $('teacher-pin-status').textContent = 'Ο έλεγχος του PIN δεν είναι διαθέσιμος. Άνοιξε τη σελίδα από τον ιστότοπο της Εξέτασις.';
  } finally {
    button.disabled = false;
  }
};

const picker = $('teacher-pack');
picker.replaceChildren(...SPECIALTIES.map(pack => new Option(pack.shortName, pack.id)));
if (SPECIALTIES.some(pack => pack.id === sets.last)) picker.value = sets.last;
picker.onchange = loadPack;

async function loadPack() {
  const request = ++loadId;
  item = SPECIALTIES.find(pack => pack.id === picker.value);
  bank = [];
  selected = [];
  renderSet();
  $('teacher-generate').disabled = true;
  $('teacher-topic').replaceChildren(new Option('Όλες', ''));
  $('teacher-status').textContent = 'Φόρτωση τράπεζας θεμάτων…';
  try {
    const questions = await loadBank(item);
    if (request !== loadId) return;
    bank = questions.filter(question => !question.ungraded);
    const index = new Map(bank.map(q => [key(q), q]));
    const saved = sets[item.id];
    if (Array.isArray(saved)) selected = [...new Set(saved)].map(id => index.get(id)).filter(Boolean).slice(0, 30);
    for (const [id, label] of Object.entries(item.topics)) {
      if (bank.some(q => q.topic === id)) $('teacher-topic').add(new Option(label, id));
    }
    $('teacher-generate').disabled = false;
    $('teacher-status').textContent = selected.length ? `${selected.length} αποθηκευμένα θέματα.` : '';
    renderSet();
  } catch {
    if (request !== loadId) return;
    $('teacher-status').textContent = 'Η τράπεζα χρειάζεται σύνδεση ή προηγούμενη λήψη της ειδικότητας.';
    $('teacher-generate').disabled = false;
  }
}

function eligibleQuestions() {
  const direction = $('teacher-direction').value;
  const topic = $('teacher-topic').value;
  const type = $('teacher-type').value;
  return bank.filter(q => (!direction || q.g === direction) && (!topic || q.topic === topic) && (!type || q.t === type));
}

function saveSet() {
  sets[item.id] = selected.map(key);
  sets.last = item.id;
  try { localStorage.setItem(setKey, JSON.stringify(sets)); }
  catch { $('teacher-status').textContent = 'Το σύνολο είναι διαθέσιμο σε αυτήν την καρτέλα.'; }
}

$('teacher-filters').onsubmit = async event => {
  event.preventDefault();
  if (!bank.length) await loadPack();
  if (!bank.length) return;
  const pool = eligibleQuestions();
  const amount = Number($('teacher-amount').value);
  if (!pool.length) {
    $('teacher-status').textContent = 'Δεν υπάρχουν θέματα με αυτά τα φίλτρα.';
    return;
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  selected = pool.slice(0, amount);
  $('teacher-status').textContent = `${selected.length} θέματα στο σύνολο.`;
  saveSet();
  renderSet();
};

function control(label, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.onclick = action;
  return button;
}

function renderSet() {
  const list = $('teacher-set');
  list.replaceChildren();
  $('teacher-actions').hidden = !selected.length;
  selected.forEach((q, index) => {
    const row = document.createElement('li');
    const label = document.createElement('strong');
    label.textContent = `${index + 1}. ${group(q)} · PDF #${q.n}`;
    const preview = document.createElement('details');
    const summary = document.createElement('summary');
    const figures = document.createElement('div');
    summary.textContent = item.topics[q.topic] || 'Προεπισκόπηση';
    preview.append(summary, figures);
    preview.ontoggle = () => {
      if (preview.open && !figures.childElementCount) showImages(item, q, figures);
      if (!preview.open) figures.replaceChildren();
    };
    const swap = control('Αλλαγή', () => {
      const pool = eligibleQuestions().filter(question => !selected.includes(question));
      if (!pool.length) {
        $('teacher-status').textContent = 'Άλλαξε φίλτρα για να βρεις διαθέσιμο θέμα.';
        return;
      }
      replacing = index;
      $('teacher-replacement').replaceChildren(...pool.map(q => new Option(
        `${group(q)} #${q.n} · ${item.topics[q.topic] || ''}`, key(q))));
      $('teacher-replace').showModal();
      $('teacher-replacement').focus();
    });
    swap.setAttribute('aria-label', `Αλλαγή θέματος ${index + 1}`);
    row.append(label, swap, preview);
    list.append(row);
  });
}

$('teacher-replace-close').onclick = () => $('teacher-replace').close();
$('teacher-replace-form').onsubmit = event => {
  event.preventDefault();
  const replacement = bank.find(q => key(q) === $('teacher-replacement').value);
  if (!replacement || selected.includes(replacement)) return;
  selected[replacing] = replacement;
  $('teacher-replace').close();
  $('teacher-status').textContent = `Το θέμα ${replacing + 1} αντικαταστάθηκε.`;
  saveSet();
  renderSet();
  $('teacher-set').children[replacing].querySelector('button').focus();
};

function questionImage(source, q, index) {
  const image = new Image();
  image.src = source;
  image.alt = `PDF #${q.n} · Σελίδα ${q.pages[index]}`;
  return image;
}

async function showImages(pack, q, parent) {
  const loading = document.createElement('p');
  loading.textContent = 'Φόρτωση εκφώνησης…';
  parent.replaceChildren(loading);
  try {
    const sources = await questionImages(pack, q);
    if (parent.firstChild !== loading) return;
    parent.replaceChildren(...sources.map((source, i) => {
      const figure = document.createElement('figure');
      figure.className = 'teacher-figure';
      figure.style.setProperty('--teacher-frame', `${10000 / questionFrame(pack.id, q)}%`);
      const image = questionImage(source, q, i);
      image.className = 'questionimg';
      figure.append(image);
      return figure;
    }));
  } catch {
    if (parent.firstChild !== loading) return;
    loading.textContent = 'Η εικόνα χρειάζεται σύνδεση ή προηγούμενη λήψη.';
    loading.append(' ', control('Επανάληψη', () => showImages(pack, q, parent)));
  }
}

const projector = $('teacher-present');
$('teacher-project').onclick = () => {
  presented = 0;
  projector.showModal();
  project();
};
$('teacher-prev').onclick = () => { presented--; project(); };
$('teacher-next').onclick = () => { presented++; project(); };
$('teacher-reveal').onclick = () => {
  const solution = $('teacher-solution');
  solution.hidden = !solution.hidden;
  $('teacher-reveal').setAttribute('aria-expanded', String(!solution.hidden));
  $('teacher-reveal').textContent = solution.hidden ? 'Εμφάνιση λύσης' : 'Απόκρυψη λύσης';
};
projector.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' && !$('teacher-prev').disabled) $('teacher-prev').click();
  if (event.key === 'ArrowRight' && !$('teacher-next').disabled) $('teacher-next').click();
});
projector.addEventListener('close', () => $('teacher-present-images').replaceChildren());

function project() {
  const q = selected[presented];
  const title = $('teacher-present-title');
  title.textContent = `Θέμα ${presented + 1}/${selected.length} · PDF #${q.n}`;
  $('teacher-solution').hidden = true;
  $('teacher-solution').textContent = solutionText(q);
  $('teacher-reveal').setAttribute('aria-expanded', 'false');
  $('teacher-reveal').textContent = 'Εμφάνιση λύσης';
  $('teacher-prev').disabled = presented === 0;
  $('teacher-next').disabled = presented === selected.length - 1;
  projector.scrollTop = 0;
  title.focus();
  showImages(item, q, $('teacher-present-images'));
}

$('teacher-print').onclick = () => printSet(false);
$('teacher-key').onclick = () => printSet(true);

async function printSet(answerKey) {
  if (printing || !selected.length) return;
  printing = true;
  const paper = $('print-root');
  const pack = item;
  const questions = selected.slice();
  const heading = document.createElement('h1');
  heading.textContent = answerKey ? 'Εξέτασις · Λύσεις εκπαιδευτικού' : 'Εξέτασις · Φύλλο εργασίας';
  const specialty = document.createElement('p');
  specialty.textContent = pack.name;
  paper.replaceChildren(heading, specialty);
  if (!answerKey) {
    const name = document.createElement('p');
    name.textContent = 'Όνομα ____________________________________';
    paper.append(name);
  }
  try {
    $('teacher-status').textContent = 'Προετοιμασία εκτύπωσης…';
    for (const [i, q] of questions.entries()) {
      const block = document.createElement('article');
      const title = document.createElement('h2');
      title.textContent = `${i + 1}. ${group(q)} · PDF #${q.n}`;
      block.append(title);
      if (!answerKey) {
        const sources = await questionImages(pack, q);
        const images = sources.map((source, index) => questionImage(source, q, index));
        await Promise.all(images.map(image => image.decode()));
        block.append(...images);
      }
      const text = document.createElement('p');
      text.textContent = answerKey ? solutionText(q) : 'Απάντηση ____________________________________';
      block.append(text);
      paper.append(block);
    }
    $('teacher-status').textContent = '';
    window.print();
  } catch {
    $('teacher-status').textContent = 'Η εκτύπωση χρειάζεται όλες τις εικόνες του συνόλου. Δοκίμασε με σύνδεση.';
    paper.replaceChildren();
  } finally {
    printing = false;
  }
}

$('teacher-share-open').onclick = () => {
  const url = assignmentLink(item, selected);
  $('teacher-url').value = url;
  $('teacher-copy-status').textContent = '';
  $('teacher-qr').hidden = !drawAssignmentQR(url, $('teacher-qr'));
  $('teacher-share').showModal();
  $('teacher-url').select();
};
$('teacher-copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('teacher-url').value);
    $('teacher-copy-status').textContent = 'Ο σύνδεσμος αντιγράφηκε.';
  } catch {
    $('teacher-url').select();
    $('teacher-copy-status').textContent = 'Αντίγραψε τον επιλεγμένο σύνδεσμο.';
  }
};

function drawAssignmentQR(url, canvas) {
  // ISO/IEC 18004 byte mode, version 9-L, two 116-byte blocks.
  const bytes = new TextEncoder().encode(url);
  if (bytes.length > 230) return false;
  const capacity = 232, blockSize = 116, paritySize = 30, size = 53;
  const bits = [];
  function append(value, count) {
    for (let i = count - 1; i >= 0; i--) bits.push(value >>> i & 1);
  }
  append(4, 4);
  append(bytes.length, 8);
  for (const byte of bytes) append(byte, 8);
  append(0, 4);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0; data.length < capacity; pad++) data.push(pad % 2 ? 0x11 : 0xec);

  function multiply(a, b) {
    let value = 0;
    for (; b; b >>>= 1) {
      if (b & 1) value ^= a;
      a = a & 0x80 ? (a << 1) ^ 0x11d : a << 1;
    }
    return value;
  }
  let generator = [1], root = 1;
  for (let degree = 0; degree < paritySize; degree++) {
    const next = new Uint8Array(generator.length + 1);
    generator.forEach((value, i) => {
      next[i] ^= value;
      next[i + 1] ^= multiply(value, root);
    });
    generator = next;
    root = multiply(root, 2);
  }
  function remainder(block) {
    const extended = Uint8Array.from([...block, ...new Uint8Array(paritySize)]);
    block.forEach((_, i) => {
      const factor = extended[i];
      generator.forEach((value, j) => { extended[i + j] ^= multiply(value, factor); });
    });
    return extended.slice(block.length);
  }
  const left = remainder(data.slice(0, blockSize)), right = remainder(data.slice(blockSize));
  const stream = [];
  for (let i = 0; i < blockSize; i++) stream.push(data[i], data[i + blockSize]);
  for (let i = 0; i < paritySize; i++) stream.push(left[i], right[i]);

  const modules = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const set = (x, y, black) => { modules[y][x] = Number(black); };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [x, y] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      if (x + dx < 0 || y + dy < 0 || x + dx >= size || y + dy >= size) continue;
      const distance = Math.max(Math.abs(dx), Math.abs(dy));
      set(x + dx, y + dy, distance !== 2 && distance !== 4);
    }
  }
  for (const [x, y] of [[26, 6], [6, 26], [26, 26], [46, 26], [26, 46], [46, 46]]) {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }
  let version = 9;
  for (let i = 0; i < 12; i++) version = (version << 1) ^ ((version >>> 11) * 0x1f25);
  version |= 9 << 12;
  for (let i = 0; i < 18; i++) {
    const a = size - 11 + i % 3, b = Math.floor(i / 3), bit = version >>> i & 1;
    set(a, b, bit);
    set(b, a, bit);
  }
  const format = 0x77c4; // Level L, mask pattern 0.
  for (let i = 0; i < 15; i++) {
    const bit = format >>> i & 1;
    if (i < 6) set(8, i, bit);
    else if (i < 8) set(8, i + 1, bit);
    else if (i === 8) set(7, 8, bit);
    else set(14 - i, 8, bit);
    if (i < 8) set(size - 1 - i, 8, bit);
    else set(8, size - 15 + i, bit);
  }
  set(8, size - 8, 1);
  let index = 0, upward = true;
  for (let x = size - 1; x > 0; x -= 2) {
    if (x === 6) x--;
    for (let row = 0; row < size; row++) {
      const y = upward ? size - row - 1 : row;
      for (let column = x; column >= x - 1; column--) {
        if (modules[y][column] !== -1) continue;
        const bit = stream[index >>> 3] >>> (7 - index % 8) & 1;
        set(column, y, bit ^ Number((column + y) % 2 === 0));
        index++;
      }
    }
    upward = !upward;
  }
  if (index !== stream.length * 8) return false;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000';
  modules.forEach((row, y) => row.forEach((black, x) => {
    if (black) context.fillRect((x + 4) * 4, (y + 4) * 4, 4, 4);
  }));
  return true;
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready)
    .then(({ active }) => active?.postMessage({ type: 'CACHE_PAGE', page: 'teacher.html' })).catch(() => {});
}

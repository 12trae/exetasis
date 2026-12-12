'use strict';

const key = q => q.g + q.n;

const banks = new Map();

const imageParts = new Map();

const loadingImageParts = new Map();

const letters = ['Α', 'Β', 'Γ', 'Δ', 'Ε', 'ΣΤ', 'Ζ', 'Η', 'Θ', 'Ι', 'Κ', 'Λ'];

const choiceLabels = q => q.t === 'tf' ? ['Σ', 'Λ'] : (q.choices || letters.slice(0, q.o));

const matchLabels = q => q.labels || q.displayLabels || letters.slice(0, q.c.length);

function loadScript(file, read) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = file;
    script.onload = () => {
      script.remove();
      const value = read();
      if (value) resolve(value);
      else reject(Error('Content unavailable'));
    };
    script.onerror = () => {
      script.remove();
      reject(Error('Content unavailable'));
    };
    document.head.append(script);
  });
}

function loadBank(item) {
  if (!banks.has(item.id)) {
    const pending = loadScript(item.bankFile, () => {
      const questions = globalThis.exetasisBanks?.[item.id];
      if (questions?.length !== item.count) return null;
      return questions;
    }).catch(error => {
      banks.delete(item.id);
      throw error;
    });
    banks.set(item.id, pending);
  }
  return banks.get(item.id);
}


function loadImagePart(id) {
  if (imageParts.has(id)) {
    const data = imageParts.get(id);
    imageParts.delete(id);
    imageParts.set(id, data);
    return Promise.resolve(data);
  }
  if (!loadingImageParts.has(id)) {
    const task = loadScript(`typed-packs/${id}.js`, () => globalThis.exetasisImages?.[id])
      .then(images => {
        delete globalThis.exetasisImages[id];
        imageParts.set(id, images);
        if (imageParts.size > 4) imageParts.delete(imageParts.keys().next().value);
        return images;
      }).finally(() => loadingImageParts.delete(id));
    loadingImageParts.set(id, task);
  }
  return loadingImageParts.get(id);
}


function answerText(q, answer) {
  if (q.t === 'match') {
    const labels = matchLabels(q);
    return answer.map((value, i) => {
      const selected = Array.isArray(value) ? value : value === null ? [] : [value];
      return labels[i] + ' → ' + (selected.map(index => {
        const text = q.rightText[index - 1];
        return text ? index + ' (' + text + ')' : index;
      }).join(', ') || '—');
    }).join(' · ');
  }
  if (q.t === 'tf') return answer.map(value => value === 'Σ' ? 'Σωστό' : 'Λάθος').join(', ') || '—';
  const labels = choiceLabels(q);
  return answer.map(label => {
    const text = q.optionText[labels.indexOf(label)];
    return text ? label + ' (' + text + ')' : label;
  }).join(', ') || '—';
}
function solutionText(q) {
  const answer = q.ungraded ? q.printedAnswer : answerText(q, q.c);
  const pages = q.answerPages || (q.answerPage ? [q.answerPage] : []);
  const reference = pages.length ? ' (σελ. ' + pages.join(', ') + ')' : '';
  return 'Λύση PDF: ' + answer + reference + (q.note ? ' · ' + q.note : '');
}

const group = q => q.g === 'T' ? 'Θεωρητική' : 'Πρακτική';

function questionImages(item, q) {
  if (!q.figures?.length) return Promise.resolve([]);
  return loadImagePart(`${item.id}-${q.imagePart}`).then(part => {
      const images = part[q.imageIndex];
      if (images?.length !== q.figures.length) throw Error('Missing diagram');
      return images;
    });
}

function assignmentLink(item, questions) {
  const url = new URL('./', location.href);
  url.searchParams.set('set', [item.id, ...questions.map(key)].join('.'));
  return url.href;
}

function readAssignment(value) {
  const [id, ...ids] = value.split('.');
  const item = SPECIALTIES.find(item => item.id === id);
  if (!item || ids.length < 1 || ids.length > 30 || new Set(ids).size !== ids.length ||
      ids.some(id => !/^[TP][1-9]\d{0,2}$/.test(id))) return null;
  return { item, ids };
}

'use strict';

function questionLabel(label, text) {
  const row = document.createElement('span');
  row.className = 'question-label';
  const tag = document.createElement('span');
  tag.className = 'question-letter';
  tag.textContent = label;
  row.append(tag);
  if (text && text !== label) {
    const body = document.createElement('span');
    body.textContent = text;
    row.append(body);
  }
  return row;
}

function diagramGroup(item, q, at, target, zoom) {
  const entries = (q.figures || []).map((figure, index) => ({ ...figure, index }))
    .filter(figure => figure.at === at);
  if (!entries.length) return Promise.resolve();
  const frame = document.createElement(target.tagName === 'BUTTON' ? 'span' : 'div');
  frame.className = 'diagram-group';
  target.append(frame);
  return questionImages(item, q).then(sources => {
    return Promise.all(entries.map(async ({ index, page, w, h }) => {
      const img = document.createElement('img');
      img.className = 'questionimg diagram-image';
      img.width = w;
      img.height = h;
      img.decoding = 'async';
      img.alt = `Σχήμα ${index + 1} · PDF σελ. ${page}`;
      img.src = sources[index];
      if (!zoom) {
        frame.append(img);
      } else {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'image-open';
        button.setAttribute('aria-label', 'Μεγέθυνση: ' + img.alt);
        button.onclick = () => zoom(img, 1);
        button.append(img);
        frame.append(button);
      }
      await img.decode();
    }));
  }).catch(error => {
    frame.textContent = 'Το σχήμα χρειάζεται σύνδεση ή προηγούμενη λήψη.';
    throw error;
  });
}

function showQuestion(item, q, target, { answers = true, zoom } = {}) {
  const stem = document.createElement('p');
  stem.className = 'question-stem';
  stem.textContent = q.stem;
  target.replaceChildren(stem);
  const pending = [diagramGroup(item, q, 'stem', target, zoom)];

  function optionList(heading, prefix, labels, texts, offset = 0) {
    const column = document.createElement('section');
    column.className = 'question-column';
    const label = document.createElement('h3');
    label.textContent = heading;
    const list = document.createElement('ul');
    list.className = 'question-options';
    list.classList.toggle('diagram-options', prefix === 'right:' && texts.every(text => !text));
    for (const [i, mark] of labels.entries()) {
      const row = document.createElement('li');
      row.append(questionLabel(mark, texts[i]));
      pending.push(diagramGroup(item, q, prefix + (prefix === 'choice:' ? mark : i + offset), row, zoom));
      list.append(row);
    }
    column.append(label, list);
    return column;
  }

  if (q.t === 'match') {
    const columns = document.createElement('div');
    columns.className = 'matching-reference';
    if (answers) columns.append(optionList('Στήλη 1', 'left:', matchLabels(q), q.leftText));
    columns.append(optionList('Στήλη 2', 'right:',
      q.rightText.map((_, i) => String(i + 1)), q.rightText, 1));
    target.append(columns);
  } else if (answers && q.t === 'mc') {
    target.append(optionList('Επιλογές', 'choice:', choiceLabels(q), q.optionText));
  } else if (answers) {
    target.append(optionList('Επιλογές', 'choice:', ['Σ', 'Λ'], ['Σωστό', 'Λάθος']));
  }
  return Promise.all(pending);
}

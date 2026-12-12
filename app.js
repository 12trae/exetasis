'use strict';
const $ = id => document.getElementById(id);
const themeKey = 'exetasis-theme';
const fmt = n => n.toLocaleString('el-GR', { maximumFractionDigits: 2 });
let pack, bank, gradedBank, exam, topics, KEY, examCount, examDuration, byId, data;
let storageOK = true;
let loadingPack = null;
let sharedQuestions = [];
let sharedPack = null;
const memoryProgress = new Map();
const modes={exam:'Προσομοίωση εξέτασης',study:'Μελέτη',quick:'Γρήγορο τεστ',mistakes:'Εξάσκηση λαθών',bookmarks:'Αποθηκευμένα θέματα'}, kind=q=>q.t==='match'?(q.multi?'Πολλαπλές αντιστοιχίσεις':'Αντιστοίχιση'):q.t==='tf'?'Σωστό / Λάθος':q.c.length>1?'Πολλαπλές σωστές επιλογές':'Μία σωστή επιλογή';
const icons={home:'<path d="m3 10 9-7 9 7v10H4V10m5 10v-7h6v7"/>',book:'<path d="M12 6v15M3 4c4-1 7 0 9 3 2-3 5-4 9-3v14c-4-1-7 0-9 3-2-3-5-4-9-3Z"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',chart:'<path d="M3 3v18h18M7 16l4-5 4 2 6-7"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/><circle cx="12" cy="12" r="8"/>',bolt:'<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'};
Object.assign(icons, {
  layers: '<path d="m12 4 8 4-8 4-8-4 8-4Zm-8 8 8 4 8-4M4 16l8 4 8-4"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  download: '<path d="M4 15v4h16v-4M12 4v11m-4-4 4 4 4-4"/>',
  exit: '<path d="M10 4H5v16h5m5-12 4 4-4 4m4-4H9"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  moon: '<path d="M20.7 14.2A9 9 0 0 1 9.8 3.3a9 9 0 1 0 10.9 10.9Z"/>'
});
document.querySelectorAll('[data-icon]').forEach(x=>x.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[x.dataset.icon]}</svg>`);
function fresh(){return {version:2,specialty:pack.id,stats:{},bookmarks:[],history:[],session:null,settings:{paper:false,large:false,low:false,haptic:false}}}
function blank(q){return q.t==='match'?Array(q.c.length).fill(null):[]}
function validAnswer(q, answer) {
  if (!Array.isArray(answer)) return false;
  if (q.t === 'match') {
    const validNumber = value => Number.isInteger(value) && value >= 1 && value <= q.o;
    return answer.length === q.c.length && answer.every(value => {
      if (value === null) return true;
      if (!q.multi) return validNumber(value);
      return Array.isArray(value) && value.length > 0 && value.every(validNumber) &&
        new Set(value).size === value.length;
    });
  }
  const options = choiceLabels(q);
  return answer.length <= options.length && new Set(answer).size === answer.length &&
    answer.every(value => options.includes(value));
}
function validSession(s,history=false){if(!s||typeof s!=='object'||!Object.hasOwn(modes,s.mode)||!Array.isArray(s.ids)||!s.ids.length||s.ids.length>bank.length||new Set(s.ids).size!==s.ids.length||!s.ids.every(id=>byId.has(id)&&!byId.get(id).ungraded)||!Array.isArray(s.answers)||s.answers.length!==s.ids.length||!s.answers.every((a,i)=>validAnswer(byId.get(s.ids[i]),a)))return false;if(s.mode==='exam'&&(s.ids.length!==examCount||s.ids.slice(0,exam.theory).some(id=>!id.startsWith('T'))||s.ids.slice(exam.theory).some(id=>!id.startsWith('P'))))return false;if(history)return Number.isFinite(s.ended)&&s.ended>0&&typeof s.uid==='string';return typeof s.uid==='string'&&Number.isInteger(s.idx)&&s.idx>=0&&s.idx<s.ids.length&&Number.isFinite(s.started)&&Number.isFinite(s.deadline)&&(s.mode!=='exam'||s.deadline===s.started+examDuration)&&Array.isArray(s.flags)&&s.flags.every(i=>Number.isInteger(i)&&i>=0&&i<s.ids.length)&&Array.isArray(s.checked)&&s.checked.length===s.ids.length&&s.checked.every(v=>typeof v==='boolean')}
function validate(d){if(!d||d.version!==2||!d.stats||typeof d.stats!=='object'||Array.isArray(d.stats)||!Array.isArray(d.bookmarks)||!Array.isArray(d.history)||!d.settings||typeof d.settings!=='object')throw Error('Μη έγκυρο αρχείο προόδου.');const n=fresh();if((d.specialty??'hvac')!==pack.id)throw Error('Το αρχείο αφορά άλλη ειδικότητα.');for(const [id,v] of Object.entries(d.stats)){if(!byId.has(id)||byId.get(id).ungraded||!v||!Number.isInteger(v.attempts)||v.attempts<1||!Number.isInteger(v.correct)||v.correct<0||v.correct>v.attempts||!Number.isInteger(v.streak)||v.streak<0||v.streak>v.correct||typeof v.lastCorrect!=='boolean'||!Number.isFinite(v.last))throw Error('Μη έγκυρα στατιστικά.');n.stats[id]={attempts:v.attempts,correct:v.correct,streak:v.streak,lastCorrect:v.lastCorrect,last:v.last}}if(!d.bookmarks.every(id=>byId.has(id))||!d.history.every(s=>validSession(s,true))||d.session!==null&&!validSession(d.session))throw Error('Μη έγκυρα θέματα ή συνεδρίες.');n.bookmarks=[...new Set(d.bookmarks)];n.history=d.history.slice(0,100);n.session=d.session;for(const k of Object.keys(n.settings))n.settings[k]=d.settings[k]===true;return n}
function notice(text){$('notice').textContent=text;$('notice').classList.toggle('hidden',!text)}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    memoryProgress.delete(KEY);
    storageOK = true;
    return true;
  } catch {
    memoryProgress.set(KEY, data);
    storageOK = false;
    notice('Η τοπική αποθήκευση δεν είναι διαθέσιμη. Εξήγαγε την πρόοδο πριν κλείσεις.');
    return false;
  }
}
const homePage = () => pack ? 'home' : 'specialties';
let page='specialties', result=null, interval=null, bankPage=0;
function session(){return data?.session}function question(i=session().idx){return byId.get(session().ids[i])}function any(a){return a.some(x=>x!==null)}function complete(q,a){return q.t==='match'?a.every(x=>x!==null):a.length>0}
function score(q, answer) {
  let hits;
  let required = q.c.length;
  if (q.multi) {
    required = q.c.reduce((total, values) => total + values.length, 0);
    hits = q.c.reduce((total, values, i) => {
      const selected = answer[i] || [];
      return total + (selected.length > values.length ? 0 : values.filter(value => selected.includes(value)).length);
    }, 0);
  } else if (q.t === 'match') {
    hits = q.c.filter((value, i) => answer[i] === value).length;
  } else {
    hits = answer.length > q.c.length ? 0 : q.c.filter(value => answer.includes(value)).length;
  }
  const fraction = hits / required;
  return q.g === 'T' ? Number(fraction === 1) : 5 * fraction;
}
function max(q){return q.g==='T'?1:5}function full(q,a){return score(q,a)===max(q)}
function calculate(s){const qs=s.ids.map(id=>byId.get(id)), vals=qs.map((q,i)=>score(q,s.answers[i]));const t=vals.reduce((a,v,i)=>a+(qs[i].g==='T'?v:0),0),p=vals.reduce((a,v,i)=>a+(qs[i].g==='P'?v:0),0),n=vals.filter((v,i)=>v===max(qs[i])).length;const raw=s.mode==='exam'?(t/exam.theory+p/(exam.practical*5))*10:20*qs.reduce((a,q,i)=>a+vals[i]/max(q),0)/qs.length;return {vals,t,p,raw,pass:raw>=exam.pass-1e-9,full:n}}
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function show(id) {
  closeImage();
  notice('');
  page = id;
  document.body.classList.toggle('awaiting-specialty', !pack);
  document.body.classList.toggle('on-specialties', id === 'specialties');
  document.body.classList.toggle('in-session', id === 'exam');
  document.querySelectorAll('.page').forEach(section => {
    section.classList.toggle('hidden', section.id !== id);
  });
  document.querySelectorAll('#tabs button').forEach(button => {
    const target = button.dataset.page;
    const current = target === id || (target === 'specialties' && id === 'home');
    button.classList.toggle('current', current);
    button.setAttribute('aria-current', current ? 'page' : 'false');
  });
  if (id === 'home') {
    renderHome();
    refreshPackStatus();
  }
  if (id === 'practice') practiceCount();
  if (id === 'bank') renderBank();
  if (id === 'stats') renderStats();
  if (id === 'settings' && pack) {
    applySettings();
    refreshPackStatus();
  }
  if (id === 'specialties') renderSpecialties();
  window.scrollTo(0, 0);
}
function focusHeading() {
  const heading = document.querySelector('#' + page + ' h1');
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}
function route(id) {
  if (!pack && id !== 'specialties' && id !== 'settings') id = 'specialties';
  if (page === 'exam' && id !== 'exam') save();
  show(id);
  focusHeading();
}
function newSession(mode, qs) {
  if (!qs.length || session() && !confirm('Υπάρχει αποθηκευμένη συνεδρία. Να αντικατασταθεί;')) return false;
  const started = Date.now();
  data.session = { uid: started + '-' + Math.random().toString(36).slice(2), mode,
    ids: qs.map(key), answers: qs.map(blank), checked: qs.map(() => false),
    idx: 0, flags: [], started, deadline: mode === 'exam' ? started + examDuration : 0 };
  save();
  resume();
  return true;
}
async function startExam() {
  const selected = pack;
  if (!navigator.onLine && location.protocol !== 'file:' &&
      !bank[0].imgs && !await askWorker('PACK_STATUS', selected.id, 4000)) {
    if (selected === pack) notice('Η λήψη των θεμάτων δεν έχει ολοκληρωθεί. Για εξέταση εκτός σύνδεσης, αποθήκευσε πρώτα την ειδικότητα από τις Ρυθμίσεις με σύνδεση.');
    return;
  }
  if (selected !== pack || !['home', 'results'].includes(page)) return;
  newSession('exam', [
    ...shuffle(gradedBank.filter(q => q.g === 'T')).slice(0, exam.theory),
    ...shuffle(gradedBank.filter(q => q.g === 'P')).slice(0, exam.practical)
  ]);
}
function resume(){if(!session())return;show('exam');render();focusHeading();tick()}
function tick(){const s=session();if(!s)return;if(s.mode==='exam'){const remain=Math.max(0,Math.ceil((s.deadline-Date.now())/1000));$('timer').textContent=[Math.floor(remain/3600),Math.floor(remain%3600/60),remain%60].map(n=>String(n).padStart(2,'0')).join(':');$('timer').classList.toggle('urgent',remain<300);if(!remain)finish(true)}else $('timer').textContent='Χωρίς χρόνο'}
function pics(q, parent) {
  const item = pack;
  const partId = `${item.id}-${q.imagePart}`;
  const frameWidth = questionFrame(item.id, q);
  const images = q.imgs || imageParts.get(partId)?.[q.imageIndex];
  if (images) {
    renderImages(q, parent, images, frameWidth);
    return;
  }
  const status = document.createElement('div');
  status.className = 'image-load image-placeholder';
  status.setAttribute('role', 'status');
  status.textContent = 'Φόρτωση θέματος…';
  if (parent.id === 'question') {
    const height = questionRatios.get(q)?.reduce((total, ratio) => total + ratio, 0);
    if (height) {
      status.style.aspectRatio = String(frameWidth / 100 / height);
      status.style.marginBottom = `${q.pages.length * 9 + 20}px`;
    }
  }
  parent.replaceChildren(status);
  questionImages(item, q).then(images => {
    if (parent.firstChild !== status) return;
    renderImages(q, parent, images, frameWidth);
  }).catch(() => {
    if (parent.firstChild !== status) return;
    status.classList.remove('image-placeholder');
    status.removeAttribute('style');
    status.textContent = 'Το θέμα δεν φορτώθηκε. Χρειάζεται σύνδεση ή αποθηκευμένη ειδικότητα.';
    status.append(makeButton('Επανάληψη', () => pics(q, parent)));
  });
}

function renderImages(q, parent, images, frameWidth) {
  const scale = 100 / frameWidth;
  parent.replaceChildren();
  images.forEach((src, index) => {
    const img = document.createElement('img');
    img.className = 'questionimg';
    img.src = src;
    img.alt = `Ερώτηση ${q.n} · ${group(q)}, σελίδα ${q.pages[index]}`;
    const ratio = questionRatios.get(q)?.[index];
    if (ratio) {
      img.width = 2048;
      img.height = Math.round(ratio * 2048);
    }
    img.decoding = 'async';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'image-open';
    button.setAttribute('aria-label', 'Μεγέθυνση: ' + img.alt);
    if (scale > 1) button.style.setProperty('--question-image-width', `${scale * 100}%`);
    button.append(img);
    button.onclick = () => openImage(img, scale);
    parent.append(button);
  });
  const hint = document.createElement('div');
  hint.className = 'image-hint';
  hint.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5M7 10h6m-3-3v6"/></svg> Πάτησε την εικόνα για μεγέθυνση';
  parent.append(hint);
}
function makeButton(text,fn,selected=false){const b=document.createElement('button');b.type='button';b.textContent=text;b.classList.toggle('selected',selected);if(arguments.length>2)b.setAttribute('aria-pressed',String(selected));b.onclick=fn;return b}
function vibe(){if(data.settings.haptic&&navigator.vibrate)navigator.vibrate(12)}function immediate(s){return ['study','mistakes','bookmarks'].includes(s.mode)}
function render(){const s=session();if(!s||page!=='exam')return;const q=question();$('session-label').textContent=modes[s.mode];$('qtitle').textContent=`Ερώτηση ${s.idx+1}/${s.ids.length} · ${group(q)}`;$('type').textContent=kind(q);$('points').textContent=s.mode==='exam'?`Μέγιστο ${max(q)} ${max(q)===1?'μονάδα':'μονάδες'}`:topics[q.topic];$('pause-note').textContent=s.mode==='exam'?'Ο χρόνος της εξέτασης συνεχίζει.':'Η συνεδρία αποθηκεύεται στη συσκευή.';$('prev').disabled=s.idx===0;$('next').disabled=false;$('next').textContent=s.idx===s.ids.length-1?'Ολοκλήρωση →':'Επόμενη →';$('flag').setAttribute('aria-pressed',String(s.flags.includes(s.idx)));$('bookmark').setAttribute('aria-pressed',String(data.bookmarks.includes(key(q))));$('bookmark').textContent=data.bookmarks.includes(key(q))?'★ Αποθηκευμένη':'☆ Αποθήκευση';pics(q,$('question'));renderAnswers();nav();tick()}
function updateAnswer(a){const s=session();if(!s||s.checked[s.idx])return;s.answers[s.idx]=a;vibe();save();renderAnswers();nav();if(immediate(s)&&question().t!=='match'&&question().c.length===1&&a.length)checkAnswer()}
function renderAnswers() {
  const s = session(), q = question(), selected = s.answers[s.idx], locked = s.checked[s.idx];
  const container = $('answers');
  container.replaceChildren();
  if (q.t === 'match') {
    const labels = matchLabels(q);
    for (let i=0; i<labels.length; i++) {
      const row = document.createElement('div');
      row.className = 'match';
      row.classList.toggle('match-text-labels', labels[i].length > 2);
      const label = document.createElement('label');
      label.textContent = labels[i] + ' →';
      label.htmlFor = 'pair' + i;
      if (q.multi) {
        const group = document.createElement('div');
        group.className = 'match-options';
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', 'Αντιστοιχίσεις για ' + labels[i]);
        for (let choice=1; choice<=q.o; choice++) {
          const current = selected[i] || [];
          const selectedValue = current.includes(choice);
          const button = makeButton(String(choice), () => {
            const copy = selected.slice();
            const next = selectedValue ? current.filter(value => value !== choice) : [...current, choice];
            copy[i] = next.length ? next : null;
            updateAnswer(copy);
            $(button.id)?.focus({ preventScroll: true });
          }, selectedValue);
          button.id = 'pair' + i + '-' + choice;
          button.disabled = locked;
          group.append(button);
        }
        const marker = document.createElement('span');
        marker.textContent = label.textContent;
        marker.setAttribute('aria-hidden', 'true');
        row.append(marker, group);
      } else {
        const select = document.createElement('select');
        select.id = label.htmlFor;
        select.append(new Option('Επιλογή', ''));
        for (let option=1; option<=q.o; option++) select.append(new Option(String(option), String(option)));
        select.value = selected[i] ?? '';
        select.disabled = locked;
        select.onchange = () => {
          const copy = selected.slice();
          copy[i] = select.value ? Number(select.value) : null;
          updateAnswer(copy);
          $(select.id)?.focus({ preventScroll: true });
        };
        row.append(label, select);
      }
      container.append(row);
    }
  } else {
    const row = document.createElement('div');
    row.className = 'choices';
    for (const value of choiceLabels(q)) {
      const selectedValue = selected.includes(value);
      const button = makeButton(value === 'Σ' ? 'Σωστό' : value === 'Λ' ? 'Λάθος' : value, () => {
        if (selectedValue) updateAnswer(selected.filter(item => item !== value));
        else updateAnswer(q.c.length === 1 ? [value] : [...selected, value]);
      }, selectedValue);
      button.disabled = locked;
      row.append(button);
    }
    container.append(row);
  }
  $('clear').disabled = locked;
  $('check-answer').classList.toggle('hidden', !immediate(s) || locked);
  $('check-answer').disabled = !complete(q, selected);
  const feedback = $('feedback');
  feedback.className = 'feedback hidden';
  if (locked) {
    const ok = full(q, selected);
    feedback.className = 'feedback ' + (ok ? 'good' : 'bad');
    feedback.textContent = (ok ? 'Σωστή απάντηση. ' : 'Μη πλήρως σωστή. ') + solutionText(q);
  }
}
function checkAnswer(){const s=session();if(!s||!immediate(s)||s.checked[s.idx]||!complete(question(),s.answers[s.idx]))return;s.checked[s.idx]=true;save();renderAnswers();nav()}
function nav(){const s=session(),n=s.answers.filter((a,i)=>complete(question(i),a)).length;$('count').textContent=`Απαντημένες: ${n}/${s.ids.length}`;$('progress').max=s.ids.length;$('progress').value=n;const el=$('nav');el.replaceChildren();s.ids.forEach((id,i)=>{const q=byId.get(id),b=makeButton(String(i+1),()=>go(i));b.className=(complete(q,s.answers[i])?'answered ':'')+(i===s.idx?'active ':'')+(q.g==='P'?'part ':'')+(s.flags.includes(i)?'flagged':'');b.setAttribute('aria-label',`Ερώτηση ${i+1}${complete(q,s.answers[i])?', απαντημένη':''}${s.flags.includes(i)?', επανέλεγχος':''}`);if(i===s.idx)b.setAttribute('aria-current','step');el.append(b)})}
function go(i){const s=session();if(!s||i<0||i>=s.ids.length)return;s.idx=i;save();render();window.scrollTo(0,0);focusHeading()}
function toggleFlag(){const s=session();s.flags=s.flags.includes(s.idx)?s.flags.filter(i=>i!==s.idx):[...s.flags,s.idx];save();$('flag').setAttribute('aria-pressed',String(s.flags.includes(s.idx)));nav()}
function toggleBookmark(q){const id=key(q);data.bookmarks=data.bookmarks.includes(id)?data.bookmarks.filter(v=>v!==id):[...data.bookmarks,id];save();return data.bookmarks.includes(id)}
function bookmarkCurrent(){const q=question(),on=toggleBookmark(q);$('bookmark').setAttribute('aria-pressed',String(on));$('bookmark').textContent=on?'★ Αποθηκευμένη':'☆ Αποθήκευση'}
function track(s){s.ids.forEach((id,i)=>{const a=s.answers[i];if(!any(a))return;const ok=full(byId.get(id),a),v=data.stats[id]||{attempts:0,correct:0,streak:0,lastCorrect:false,last:0};v.attempts++;v.correct+=Number(ok);v.streak=ok?v.streak+1:0;v.lastCorrect=ok;v.last=s.ended;data.stats[id]=v})}
function finish(timeout = false) {
  const s = session();
  if (!s) return;
  const missing = s.answers.filter((a, i) => !complete(question(i), a)).length;
  if (!timeout && !confirm(`Οριστική υποβολή; Μη ολοκληρωμένες: ${missing}. Σημειωμένες για επανέλεγχο: ${s.flags.length}.`)) return;
  result = { ...s, ended: Date.now(), timeout };
  if (!data.history.some(entry => entry.uid === s.uid)) {
    track(result);
    data.history.unshift(result);
    data.history = data.history.slice(0, 100);
  }
  data.session = null;
  save();
  if (timeout && page === 'specialties') {
    if (page === 'specialties') renderSpecialties();
    notice('Η αποθηκευμένη εξέταση έληξε. Το αποτέλεσμα έχει καταχωριστεί στην Πρόοδο.');
    return;
  }
  showResult(result);
}
function retryPool(session, values) {
  const flagged = new Set(session.flags || []);
  return session.ids.map(id => byId.get(id)).filter((q, i) =>
    values[i] < max(q) || flagged.has(i));
}

function showResult(s) {
  result = s;
  const r = calculate(s), official = s.mode === 'exam';
  $('result-mode').textContent = modes[s.mode];
  $('resulttitle').textContent = official ? (r.pass ? 'Επιτυχών / Επιτυχούσα' : 'Αποτυχών / Αποτυχούσα') : 'Ολοκλήρωση εξάσκησης';
  $('resulttitle').className = official ? (r.pass ? 'good' : 'bad') : '';
  $('grade').textContent = official ? String(Math.round(r.raw)) : fmt(r.raw);
  $('grade-label').textContent = official ? 'τελικός /20' : 'ενδεικτικός /20';
  $('pct').textContent = fmt(r.raw * 5) + '%';
  $('correct').textContent = `${r.full}/${s.ids.length}`;
  $('result-art').style.backgroundImage = `url("${pack.art}")`;
  const parts = $('breakdown');
  parts.replaceChildren();
  for (const [direction, label, points] of [['T', 'Θεωρία', r.t], ['P', 'Πρακτική', r.p]]) {
    const available = s.ids.map(id => byId.get(id)).filter(q => q.g === direction)
      .reduce((sum, q) => sum + max(q), 0);
    if (!available) continue;
    const part = document.createElement('div');
    const heading = document.createElement('strong');
    const ratio = document.createElement('b');
    const bar = document.createElement('progress');
    heading.textContent = label;
    ratio.textContent = `${fmt(points)}/${available}${official ? ' · ' + fmt(points / available * 20) + '/20' : ''}`;
    bar.max = available;
    bar.value = points;
    bar.setAttribute('aria-label', label);
    part.append(heading, ratio, bar);
    parts.append(part);
  }
  $('detail').textContent = `Ακριβής βαθμός: ${fmt(r.raw)}/20. Κενές ερωτήσεις: ${s.answers.filter(a => !any(a)).length}. ${s.timeout ? 'Έληξε ο διαθέσιμος χρόνος. ' : ''}${official ? 'Κριτήριο επιτυχίας: 50% πριν τη στρογγυλοποίηση.' : 'Ισοβαρή θέματα εξάσκησης.'}`;
  const retry = retryPool(s, r.vals);
  $('retry-questions').hidden = !retry.length;
  $('retry-questions').textContent = `Δεύτερος γύρος · ${retry.length} ${retry.length === 1 ? 'θέμα' : 'θέματα'} →`;
  $('retry-questions').onclick = () => newSession('study', retry);
  $('restart').classList.toggle('primary', !retry.length);
  $('restart').textContent = official ? 'Νέα τυχαία εξέταση' : 'Νέα εξάσκηση';
  $('wrongonly').checked = true;
  show('results');
  review();
  focusHeading();
}

function review() {
  if (!result) return;
  const s = result, r = calculate(s), list = $('review');
  const flagged = new Set(s.flags || []);
  list.replaceChildren();
  s.ids.forEach((id, i) => {
    const q = byId.get(id), value = r.vals[i];
    if ($('wrongonly').checked && value === max(q) && !flagged.has(i)) return;
    const item = document.createElement('article');
    item.className = 'review';
    const title = document.createElement('h3');
    title.className = value === max(q) ? 'good' : 'bad';
    title.textContent = `${i + 1}. ${group(q)} · PDF #${q.n} · ${fmt(value)}/${max(q)}${flagged.has(i) ? ' · Επανέλεγχος' : ''}`;
    const answers = document.createElement('dl');
    answers.className = 'review-answers';
    for (const [label, text] of [['Η απάντησή σου', answerText(q, s.answers[i])], ['Επίσημη λύση', solutionText(q)]]) {
      const box = document.createElement('div');
      const heading = document.createElement('dt');
      const value = document.createElement('dd');
      heading.textContent = label;
      value.textContent = text;
      box.append(heading, value);
      answers.append(box);
    }
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const images = document.createElement('div');
    summary.textContent = 'Προβολή εκφώνησης';
    details.append(summary, images);
    details.ontoggle = () => {
      if (details.open && !images.childElementCount) pics(q, images);
      if (!details.open) images.replaceChildren();
    };
    const bookmark = makeButton(data.bookmarks.includes(id) ? '★ Αποθηκευμένη' : '☆ Αποθήκευση', () => {
      bookmark.textContent = toggleBookmark(q) ? '★ Αποθηκευμένη' : '☆ Αποθήκευση';
    });
    item.append(title, answers, details, bookmark);
    list.append(item);
  });
  if (!list.childElementCount) list.textContent = 'Δεν υπάρχουν θέματα για επανέλεγχο.';
}
function category(q){const v=data.stats[key(q)];return !v?'new':!v.lastCorrect?'wrong':v.streak>=3?'mastered':'learning'}
function practicePool(){const mode=$('mode').value;return gradedBank.filter(q=>($('direction').value==='all'||q.g===$('direction').value)&&($('topic').value==='all'||q.topic===$('topic').value)&&($('kind').value==='all'||q.t===$('kind').value)&&(mode!=='mistakes'||category(q)==='wrong')&&(mode!=='bookmarks'||data.bookmarks.includes(key(q))))}
function practiceCount(){const n=practicePool().length;$('practice-count').textContent=`${n} διαθέσιμα θέματα${n?'':' — άλλαξε τα φίλτρα ή ολοκλήρωσε μία εξέταση.'}`;$('start-practice').disabled=!n}
function startPractice(){const mode=$('mode').value;let pool=shuffle(practicePool());if(mode==='study'||mode==='mistakes'){const priority=q=>({wrong:0,new:1,learning:2,mastered:3})[category(q)];pool.sort((a,b)=>priority(a)-priority(b)||(data.stats[key(a)]?.last||0)-(data.stats[key(b)]?.last||0))}const count=$('amount').value==='all'?pool.length:Math.min(Number($('amount').value),pool.length);if(count)newSession(mode,pool.slice(0,count))}
function statNode(value,label){const d=document.createElement('div');d.className='stat';const b=document.createElement('b');b.textContent=value;const sp=document.createElement('span');sp.textContent=label;d.append(b,sp);return d}
function summaryStats(){const official=data.history.filter(h=>h.mode==='exam'),rs=official.map(calculate),seen=Object.keys(data.stats).length;return {official,rs,seen,avg:rs.length?rs.reduce((a,r)=>a+r.raw,0)/rs.length:0,best:rs.length?Math.max(...rs.map(r=>r.raw)):0,pass:rs.length?100*rs.filter(r=>r.pass).length/rs.length:0}}
function renderHome(){const s=session(),m=summaryStats();$('resume').classList.toggle('hidden',!s);$('start').classList.toggle('primary',!s);$('resume-note').hidden=!s;$('resume-note').textContent=s?`${modes[s.mode]} · ${s.answers.filter((a,i)=>complete(byId.get(s.ids[i]),a)).length}/${s.ids.length} απαντημένες`:'';$('home-stats').replaceChildren(statNode(m.official.length,'προσομοιώσεις'),statNode(m.official.length?fmt(m.avg)+'/20':'—','μέσος βαθμός'),statNode(m.official.length?fmt(m.pass)+'%':'—','επιτυχία'));$('home-coverage').value=m.seen;$('home-coverage-total').textContent=`${m.seen} / ${gradedBank.length}`;$('home-coverage-text').textContent='Θέματα με τουλάχιστον μία απάντηση';$('home-mistakes').textContent=`${bank.filter(q=>category(q)==='wrong').length} θέματα προς επανάληψη`}
function renderBank(){const dir=$('bank-dir').value,topic=$('bank-topic').value,kindval=$('bank-kind').value,st=$('bank-state').value,n=$('bank-search').value.trim();const qs=bank.filter(q=>(dir==='all'||q.g===dir)&&(topic==='all'||q.topic===topic)&&(kindval==='all'||q.t===kindval)&&(st==='all'||(st==='saved'?data.bookmarks.includes(key(q)):category(q)===st))&&(!n||String(q.n)===n));const pages=Math.max(1,Math.ceil(qs.length/20));bankPage=Math.min(bankPage,pages-1);$('bank-count').textContent=`${qs.length} θέματα`;$('bank-page').textContent=`${bankPage+1}/${pages}`;$('bank-prev').disabled=bankPage===0;$('bank-next').disabled=bankPage+1===pages;const el=$('bank-list');el.replaceChildren();const statuses={new:'Αδιάβαστη',wrong:'Επανάληψη',learning:'Υπό εκμάθηση',mastered:'Κατακτημένη'};for(const q of qs.slice(bankPage*20,bankPage*20+20)){const d=document.createElement('details');d.className='bankitem';const sum=document.createElement('summary'),text=document.createElement('span'),sub=document.createElement('small');text.textContent=`${group(q)} · #${q.n}`;sub.className='muted';sub.textContent=`${topics[q.topic]} · ${kind(q)}`;text.append(sub);const badge=document.createElement('small');badge.className='statuspill';badge.textContent=(q.ungraded?'Ελλιπής λύση':statuses[category(q)])+(data.bookmarks.includes(key(q))?' ★':'');sum.append(text,badge);const body=document.createElement('div');d.append(sum,body);d.ontoggle=()=>{if(!d.open){body.replaceChildren();return}if(body.childElementCount)return;const images=document.createElement('div');pics(q,images);const buttons=document.createElement('div');buttons.className='row bank-controls';const a=makeButton('Εμφάνιση επίσημης λύσης',()=>{answer.hidden=!answer.hidden;a.textContent=answer.hidden?'Εμφάνιση επίσημης λύσης':'Απόκρυψη λύσης'}),b=makeButton(data.bookmarks.includes(key(q))?'★ Αποθηκευμένη':'☆ Αποθήκευση',()=>{b.textContent=toggleBookmark(q)?'★ Αποθηκευμένη':'☆ Αποθήκευση';badge.textContent=(q.ungraded?'Ελλιπής λύση':statuses[category(q)])+(data.bookmarks.includes(key(q))?' ★':'')});const answer=document.createElement('div');answer.className='official';answer.hidden=true;answer.textContent=solutionText(q);buttons.append(a,b);if(!q.ungraded)buttons.append(makeButton('Εξάσκηση θέματος',()=>newSession('study',[q])));body.append(images,buttons,answer)};el.append(d)}if(!qs.length)el.textContent='Δεν βρέθηκαν θέματα με αυτά τα φίλτρα.'}
function renderStats(){const m=summaryStats();$('stats-metrics').replaceChildren(statNode(m.official.length,'προσομοιώσεις'),statNode(m.official.length?fmt(m.avg)+'/20':'—','μέσος βαθμός'),statNode(m.official.length?fmt(m.best)+'/20':'—','καλύτερος βαθμός'),statNode(m.official.length?fmt(m.pass)+'%':'—','επιτυχία'),statNode(`${m.seen}/${gradedBank.length}`,'κάλυψη'),statNode(data.history.length,'συνεδρίες στο ιστορικό'),statNode(data.bookmarks.length,'αποθηκευμένα'),statNode(bank.filter(q=>category(q)==='wrong').length,'προς επανάληψη'));const values=m.rs.slice(0,20).reverse().map(r=>r.raw);if(!values.length)$('chart').textContent='Δεν υπάρχει ακόμη ολοκληρωμένη προσομοίωση.';else{const x=i=>36+(values.length===1?150:300*i/(values.length-1)),y=v=>146-v*6.5;const pts=values.map((v,i)=>`${x(i)},${y(v)}`).join(' ');$('chart').innerHTML=`<svg class="chart-svg" viewBox="0 0 350 174" role="img" aria-label="Βαθμολογία ${values.map(fmt).join(', ')}">${[0,5,10,15,20].map(v=>`<line x1="36" x2="336" y1="${y(v)}" y2="${y(v)}" stroke="${v===10?'var(--accent)':'var(--chart-grid)'}" stroke-dasharray="${v===10?'4 4':'0'}"/><text x="26" y="${y(v)+4}" text-anchor="end" font-size="11" fill="var(--quiet)">${v}</text>`).join('')}<polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>${values.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="var(--accent)"><title>${fmt(v)}/20</title></circle>`).join('')}<text x="36" y="166" fill="var(--quiet)" font-size="10">Παλαιότερη</text><text x="336" y="166" text-anchor="end" fill="var(--quiet)" font-size="10">Νεότερη</text></svg>`}const ms=$('mastery');ms.replaceChildren();const bar=document.createElement('div');bar.className='mastery-bar';ms.append(bar);for(const [st,label,color] of [['mastered','Κατακτημένες','var(--mastered)'],['learning','Υπό εκμάθηση','var(--learning)'],['wrong','Προς επανάληψη','var(--practice-errors)'],['new','Αδιάβαστες','var(--unseen)']]){const n=gradedBank.filter(q=>category(q)===st).length,seg=document.createElement('div');seg.style.width=100*n/gradedBank.length+'%';seg.style.background=color;bar.append(seg);const row=document.createElement('div');row.className='mastery-row';const l=document.createElement('span'),dot=document.createElement('i');dot.className='dot';dot.style.background=color;l.append(dot,label);const b=document.createElement('b');b.textContent=n;row.append(l,b);ms.append(row)}const ts=$('topic-stats');ts.replaceChildren();for(const [k,l] of Object.entries(topics)){const qs=gradedBank.filter(q=>q.topic===k);if(!qs.length)continue;const n=qs.filter(q=>data.stats[key(q)]).length,row=document.createElement('div');row.className='topic-row';const label=document.createElement('span');label.textContent=l;const pr=document.createElement('progress');pr.max=qs.length;pr.value=n;const v=document.createElement('span');v.textContent=`${n}/${qs.length}`;row.append(label,pr,v);ts.append(row)}const h=$('history');h.replaceChildren();for(const s of data.history){const r=calculate(s),row=document.createElement('div');row.className='history-item';const text=document.createElement('div'),b=document.createElement('strong'),sub=document.createElement('span');b.textContent=`${modes[s.mode]} · ${fmt(r.raw)}/20`;sub.className='muted';sub.textContent=new Date(s.ended).toLocaleString('el-GR')+` · ${r.full}/${s.ids.length}`;text.append(b,sub);row.append(text,makeButton('Προβολή',()=>showResult(s)));h.append(row)}if(!h.childElementCount)h.textContent='Δεν υπάρχει ιστορικό ακόμη.'}
function applySettings(){const s=data.settings;$('paper-original').checked=s.paper;$('paper-exam').setAttribute('aria-pressed',String(s.paper));$('paper-exam').textContent=s.paper?(document.documentElement.dataset.theme==='light'?'Χρώματα θέματος':'Σκούρο PDF'):'Αρχικά χρώματα PDF';$('image-size').value=s.large?'large':'normal';$('low-effects').checked=s.low;$('haptic').checked=s.haptic;document.body.classList.toggle('large-images',s.large);document.body.classList.toggle('low-effects',s.low)}
for(const id of ['mode','amount','direction','topic','kind'])$(id).onchange=practiceCount;
for(const id of ['bank-dir','bank-topic','bank-kind','bank-state','bank-search'])$(id).addEventListener(id==='bank-search'?'input':'change',()=>{bankPage=0;renderBank()});$('bank-prev').onclick=()=>{bankPage--;renderBank()};$('bank-next').onclick=()=>{bankPage++;renderBank()};
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>route(b.dataset.page));document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{$('mode').value=b.dataset.mode;route('practice')});$('start').onclick=startExam;$('resume').onclick=resume;$('start-practice').onclick=startPractice;$('prev').onclick=()=>go(session().idx-1);$('next').onclick=()=>{const s=session();if(s.idx===s.ids.length-1)finish();else go(s.idx+1)};$('clear').onclick=()=>updateAnswer(blank(question()));$('submit').onclick=()=>finish();$('check-answer').onclick=checkAnswer;$('flag').onclick=toggleFlag;$('bookmark').onclick=bookmarkCurrent;$('pause').onclick=$('pause-top').onclick=()=>{save();show('home');$('resume').focus()};$('paper-exam').onclick=()=>{data.settings.paper=!data.settings.paper;applySettings();save()};$('homebutton').onclick=()=>show('home');$('restart').onclick=()=>{if(result?.mode==='exam')startExam();else{$('mode').value=result?.mode||'study';show('practice')}};$('wrongonly').onchange=review;
for(const [id,k] of [['paper-original','paper'],['image-size','large'],['low-effects','low'],['haptic','haptic']])$(id).onchange=()=>{data.settings[k]=id==='image-size'?$(id).value==='large':$(id).checked;applySettings();save()};$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else notice('Η πλήρης οθόνη δεν υποστηρίζεται σε αυτόν τον browser.')}catch(e){notice('Η πλήρης οθόνη δεν είναι διαθέσιμη.')}};
$('export').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='exetasis-'+pack.id+'-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};$('import').onclick=()=>$('import-file').click();$('import-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>5000000)throw Error('Το αρχείο είναι πολύ μεγάλο.');const imported=validate(JSON.parse(await f.text()));if(confirm('Αντικατάσταση όλων των τοπικών δεδομένων με το αντίγραφο;')){data=imported;save();applySettings();show(homePage());notice('Η πρόοδος εισήχθη.');tick()}}catch(err){notice('Αποτυχία εισαγωγής: '+err.message)}finally{e.target.value=''}};$('reset').onclick=()=>{if(confirm('Να διαγραφούν οριστικά η πρόοδος, το ιστορικό και η αποθηκευμένη συνεδρία;')){data=fresh();save();applySettings();show(homePage());notice('Τα τοπικά δεδομένα διαγράφηκαν.')}};
document.addEventListener('keydown',e=>{if(page!=='exam'||!session()||viewer.open||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)||e.ctrlKey||e.altKey||e.metaKey)return;const s=session(),q=question();if(e.key==='ArrowLeft'){e.preventDefault();go(s.idx-1)}else if(e.key==='ArrowRight'){e.preventDefault();go(s.idx+1)}else if(e.key.toLowerCase()==='f')toggleFlag();else if(e.key.toLowerCase()==='b')bookmarkCurrent();else if(/^[1-9]$/.test(e.key)&&q.t!=='match'&&!s.checked[s.idx]){const b=$('answers').querySelectorAll('.choices button')[Number(e.key)-1];if(b)b.click()}});
const viewer=$('image-viewer'),stage=$('viewer-stage'),viewerImage=$('viewer-image');let zoom=1,previousImageButton=null;
function applyZoom(next,center=true){const oldWidth=viewerImage.getBoundingClientRect().width||1,oldHeight=viewerImage.getBoundingClientRect().height||1;const cx=(stage.scrollLeft+stage.clientWidth/2)/oldWidth,cy=(stage.scrollTop+stage.clientHeight/2)/oldHeight;zoom=Math.max(1,Math.min(4,next));const fit=Math.max(1,stage.clientWidth-12);viewerImage.style.width=(fit*zoom)+'px';$('zoom-level').textContent=Math.round(zoom*100)+'%';$('zoom-out').disabled=zoom<=1;$('zoom-in').disabled=zoom>=4;if(center&&zoom>1){stage.scrollLeft=cx*viewerImage.getBoundingClientRect().width-stage.clientWidth/2;stage.scrollTop=cy*viewerImage.getBoundingClientRect().height-stage.clientHeight/2}else{stage.scrollLeft=0;stage.scrollTop=0}}
function openImage(img, scale) {
  if (viewer.open) return;
  previousImageButton = img.parentElement;
  viewerImage.src = img.src;
  viewerImage.alt = img.alt;
  $('viewer-title').textContent = img.alt;
  viewer.showModal();
  document.body.classList.add('viewer-open');
  applyZoom(scale, false);
}
function closeImage(){if(viewer.open)viewer.close()}
$('viewer-close').onclick=closeImage;$('zoom-in').onclick=()=>applyZoom(zoom+.5);$('zoom-out').onclick=()=>applyZoom(zoom-.5);$('zoom-fit').onclick=()=>applyZoom(1,false);
viewer.addEventListener('close',()=>{document.body.classList.remove('viewer-open');viewerImage.removeAttribute('src');if(previousImageButton&&previousImageButton.isConnected&&!previousImageButton.closest('.hidden'))previousImageButton.focus({preventScroll:true});previousImageButton=null});
window.addEventListener('resize',()=>{if(viewer.open)applyZoom(zoom,false)});

let installEvent=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;$('install').textContent='Εγκατάσταση εφαρμογής'});$('install').onclick=async()=>{if(installEvent){await installEvent.prompt();installEvent=null}else notice('Από το μενού του browser επίλεξε εγκατάσταση ή προσθήκη στην αρχική οθόνη.');};

function renderPack() {
  $('active-specialty').textContent = pack.shortName;
  $('pack-title').textContent = pack.name;
  $('exam-count').textContent = examCount;
  $('exam-minutes').textContent = exam.minutes;
  $('exam-pass').textContent = fmt(exam.pass) + '/20';
  $('home-bank').textContent = bank.length + ' θέματα με τις επίσημες λύσεις';
  $('home-coverage').max = gradedBank.length;
  $('pack-source').textContent = 'Πηγή θεμάτων · ' + pack.source;
  const cover = $('cover-art');
  delete cover.dataset.playing;
  $('cover-motion').hidden = true;
  cover.style.backgroundImage = pack.art ? `url("${pack.art}")` : '';
  cover.onclick = () => animateCover(cover, pack);
  cover.classList.toggle('specialty-plate', Boolean(pack.art));
  cover.hidden = !pack.art;
  $('shared-set').hidden = sharedPack !== pack.id;
  $('pack-rules-note').textContent = pack.note || '';
  $('pack-rules-note').hidden = !pack.note;
  for (const id of ['topic', 'bank-topic']) {
    const select = $(id);
    select.replaceChildren(new Option('Όλες', 'all'));
    for (const [value, label] of Object.entries(topics)) {
      if (bank.some(question => question.topic === value)) select.add(new Option(label, value));
    }
  }
  for (const id of ['direction', 'kind', 'bank-dir', 'bank-kind', 'bank-state']) $(id).value = 'all';
  $('bank-search').value = '';
  $('mode').value = 'study';
  $('amount').value = '20';
  bankPage = 0;
  result = null;
}

async function choosePack(item, button, followup) {
  if (loadingPack) return;
  if (pack?.id === item.id) {
    route('home');
    followup?.();
    return;
  }
  loadingPack = item.id;
  const label = button.textContent;
  button.textContent = 'Φόρτωση…';
  button.disabled = true;
  notice('');
  try {
    const questions = await loadBank(item);
    if (page !== 'specialties') return;
    if (pack && pack.id !== 'hvac') {
      banks.delete(pack.id);
      delete globalThis.exetasisBanks[pack.id];
    }
    pack = item;
    bank = questions;
    gradedBank = bank.filter(question => !question.ungraded);
    exam = pack.exam;
    topics = pack.topics;
    KEY = pack.storageKey;
    try { localStorage.setItem('exetasis-last-pack', pack.id); } catch {}
    examCount = exam.theory + exam.practical;
    examDuration = exam.minutes * 60_000;
    byId = new Map(bank.map(question => [key(question), question]));
    data = memoryProgress.get(KEY) || fresh();
    storageOK = !memoryProgress.has(KEY);
    if (storageOK) {
      try {
        const saved = localStorage.getItem(KEY);
        if (saved) data = validate(JSON.parse(saved));
      } catch {
        storageOK = false;
      }
    }
    renderPack();
    applySettings();
    route('home');
    if (!storageOK) notice('Η τοπική πρόοδος δεν μπόρεσε να διαβαστεί ή να αποθηκευτεί.');
    tick();
    followup?.();
  } catch {
    if (page === 'specialties') {
      notice('Η ειδικότητα δεν φορτώθηκε. Άνοιξέ την με σύνδεση και αποθήκευσέ την από τις Ρυθμίσεις για χρήση εκτός σύνδεσης.');
    }
  } finally {
    loadingPack = null;
    button.textContent = label;
    button.disabled = false;
  }
}

function hasSession(item) {
  if (item.id === pack?.id) return Boolean(session());
  if (memoryProgress.has(item.storageKey)) return Boolean(memoryProgress.get(item.storageKey).session);
  try {
    return Boolean(JSON.parse(localStorage.getItem(item.storageKey))?.session);
  } catch {
    return false;
  }
}

function renderSpecialties() {
  const list = $('specialty-list');
  const normalize = value => value.toLocaleLowerCase('el').normalize('NFD')
    .replace(/\p{M}/gu, '').replaceAll('ς', 'σ');
  const words = normalize($('specialty-search').value.trim()).split(/\s+/);
  const recent = $('recent-session');
  recent.replaceChildren();
  recent.hidden = Boolean(words[0]);
  if (!recent.hidden) {
    let lastId;
    try { lastId = localStorage.getItem('exetasis-last-pack'); } catch {}
    const item = SPECIALTIES.find(item => item.id === lastId && hasSession(item))
      || SPECIALTIES.find(hasSession);
    if (item) {
      const resumeButton = makeButton('Συνέχεια · ' + item.shortName + ' →',
        () => choosePack(item, resumeButton, () => { if (session()) resume(); }));
      resumeButton.className = 'primary';
      recent.append(resumeButton);
    } else {
      recent.hidden = true;
    }
  }
  const matches = SPECIALTIES.filter(item => {
    const names = normalize(item.name + ' ' + item.shortName);
    return words.every(word => names.includes(word));
  });
  $('specialty-empty').hidden = matches.length > 0;
  list.replaceChildren();
  for (const item of matches) {
    const row = document.createElement('li');
    const info = document.createElement('div');
    const title = document.createElement('h2');
    title.textContent = item.name;
    const note = document.createElement('p');
    note.textContent = item.count + ' θέματα';
    if (hasSession(item)) note.textContent += ' · Αποθηκευμένη συνεδρία';
    info.append(title, note);
    row.append(info);
    const button = makeButton('Επιλογή →', () => choosePack(item, button));
    button.dataset.specialty = item.id;
    button.setAttribute('aria-label', 'Επιλογή ειδικότητας: ' + item.name);
    button.classList.add('primary');
    row.append(button);
    list.append(row);
  }
}
$('specialty-search').addEventListener('input', renderSpecialties);
const specialtyForm = $('specialty-search-form');
specialtyForm.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    specialtyForm.requestSubmit();
  }
});
specialtyForm.addEventListener('submit', event => {
  event.preventDefault();
  const code = $('specialty-search').value.trim();
  if (code === '000') {
    location.href = 'arcade.html';
  } else if (code === '121' || code === '404') {
    location.href = 'arcade.html?code=' + code;
  }
});

$('quick-ten').onclick = () => newSession('quick', shuffle(gradedBank.slice()).slice(0, 10));
$('home-offline').onclick = () => {
  route('settings');
  $('download-pack').scrollIntoView({ block: 'center' });
};

function openSharedSet() {
  const code = new URLSearchParams(location.search).get('set');
  if (code === null) return;
  const assignment = readAssignment(code);
  const button = assignment && [...$('specialty-list').querySelectorAll('button')]
    .find(button => button.dataset.specialty === assignment.item.id);
  if (!button) {
    notice('Ο σύνδεσμος εξάσκησης δεν είναι έγκυρος.');
    return;
  }
  choosePack(assignment.item, button, () => {
    const questions = assignment.ids.map(id => byId.get(id));
    if (questions.some(q => !q || q.ungraded)) {
      notice('Ο σύνδεσμος περιέχει θέμα που δεν είναι διαθέσιμο για εξάσκηση.');
      return;
    }
    sharedQuestions = questions;
    sharedPack = pack.id;
    $('shared-set').hidden = false;
    $('shared-count').textContent = `${questions.length} θέματα · ${pack.shortName}`;
    $('shared-start').focus();
  });
}

$('shared-start').onclick = () => {
  if (sharedPack !== pack.id || !newSession('quick', sharedQuestions)) return;
  const url = new URL(location.href);
  url.searchParams.delete('set');
  history.replaceState(null, '', url.href);
};

function applyTheme(theme) {
  const light = theme === 'light';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]').content = light ? '#f8f6f0' : '#151513';
  const label = light ? 'Σκούρα εμφάνιση' : 'Φωτεινή εμφάνιση';
  $('theme-toggle').title = label;
  $('theme-toggle').querySelector('.theme-label').textContent = label;
}

$('theme-toggle').onclick = () => {
  const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(theme);
  if (pack) applySettings();
  try { localStorage.setItem(themeKey, theme); } catch {}
};

function updateConnection() {
  $('connection-label').textContent = offlineAvailable ? 'Η εφαρμογή αποθηκεύτηκε' : 'Έλεγχος λήψης…';
  $('connection').classList.toggle('ready', offlineAvailable);
}

let offlineAvailable = false;
let downloadingPack = null;

function askWorker(type, id, timeout) {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) return Promise.resolve(false);
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const finish = ready => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(ready);
    };
    const timer = setTimeout(() => finish(false), timeout);
    channel.port1.onmessage = event => finish(event.data?.ready === true);
    try { worker.postMessage({ type, id }, [channel.port2]); }
    catch { finish(false); }
  });
}

function setPackStatus(message, disabled = false) {
  $('pack-offline-state').textContent = message;
  $('download-pack').disabled = disabled;
  $('home-offline').textContent = message === 'Η ειδικότητα έχει αποθηκευτεί.'
    ? 'Διαθέσιμη εκτός σύνδεσης ✓'
    : message === 'Η ειδικότητα αποθηκεύεται…' ? 'Λήψη θεμάτων…' : 'Λήψη θεμάτων εκτός σύνδεσης →';
}

async function refreshPackStatus() {
  const selected = pack;
  if (!selected) return;
  if (downloadingPack === selected.id) {
    setPackStatus('Η ειδικότητα αποθηκεύεται…', true);
    return;
  }
  if (!navigator.serviceWorker?.controller) {
    const message = location.protocol === 'file:' ? 'Τα αρχεία είναι ήδη τοπικά.' : 'Η αποθήκευση θα είναι διαθέσιμη μόλις ετοιμαστεί η εφαρμογή.';
    setPackStatus(message, true);
    return;
  }
  if (selected.id !== downloadingPack) setPackStatus('Έλεγχος αποθήκευσης…', true);
  const ready = await askWorker('PACK_STATUS', selected.id, 4000);
  if (pack !== selected || downloadingPack === selected.id) return;
  setPackStatus(ready ? 'Η ειδικότητα έχει αποθηκευτεί.' :
    'Αποθήκευσε όλα τα θέματα της ειδικότητας για μελέτη χωρίς σύνδεση.', ready || !navigator.onLine || Boolean(downloadingPack));
}

$('download-pack').onclick = async () => {
  if (!pack || downloadingPack) return;
  const selected = pack;
  downloadingPack = selected.id;
  setPackStatus('Η ειδικότητα αποθηκεύεται…', true);
  const ready = await askWorker('PACK_DOWNLOAD', selected.id, 180000);
  downloadingPack = null;
  if (selected === pack) {
    setPackStatus(ready ? 'Η ειδικότητα έχει αποθηκευτεί.' :
      'Η λήψη δεν ολοκληρώθηκε. Δοκίμασε ξανά με σύνδεση.', ready || !navigator.onLine);
  } else if (page === 'settings') {
    refreshPackStatus();
  }
};

function offlineReady() {
  offlineAvailable = true;
  updateConnection();
  $('offline-state').textContent = 'Η εφαρμογή είναι έτοιμη για χρήση εκτός σύνδεσης. Αποθήκευσε χωριστά τις ειδικότητες που θέλεις.';
  if (page === 'settings' || page === 'home') refreshPackStatus();
}
async function prepareOffline() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') {
    $('connection-label').textContent = 'Χωρίς αποθήκευση';
    $('offline-state').textContent = 'Η λήψη για χρήση εκτός σύνδεσης είναι διαθέσιμη μέσω HTTPS (GitHub Pages).';
    return;
  }
  try {
    const registration = await navigator.serviceWorker.register('./sw.js');
    const worker = registration.installing;
    if (worker && !registration.active) {
      await new Promise((resolve, reject) => {
        function settle() {
          if (worker.state === 'activated') resolve();
          else if (worker.state === 'redundant') reject(Error('Cache installation failed'));
        }
        worker.addEventListener('statechange', settle);
        settle();
      });
    }
    await navigator.serviceWorker.ready;
    offlineReady();
  } catch {
    $('connection-label').textContent = 'Η λήψη απέτυχε';
    $('offline-state').textContent = 'Η λήψη για χρήση εκτός σύνδεσης απέτυχε. Φόρτωσε ξανά τη σελίδα με σύνδεση.';
  }
}
prepareOffline();
navigator.serviceWorker?.addEventListener('controllerchange', () => {
  if (page === 'settings' || page === 'home') refreshPackStatus();
});
window.addEventListener('online', () => { if (page === 'settings') refreshPackStatus(); });
window.addEventListener('offline', () => { if (page === 'settings') refreshPackStatus(); });
applyTheme(document.documentElement.dataset.theme);
show('specialties');
openSharedSet();
interval = setInterval(tick, 1000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') tick();
});

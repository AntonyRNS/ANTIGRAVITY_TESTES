/**
 * Editor Textual Ultra Pro Max 7.0
 * Script principal — lógica de edição, histórico e replay
 */

// ─── Estado Global ─────────────────────────────────────────────────────────────

const state = {
  // Pilhas de undo/redo  (snapshots de texto completo)
  undoStack: [],
  redoStack: [],

  // Conteúdo salvo (para Backup/Revert)
  savedContent: '',
  isSaved: true,

  // Gravação do histórico de digitação
  // Cada entrada: { type: 'snapshot', value, ts } | { type: 'cursor', selStart, selEnd, ts }
  recording: [],
  recordingStartTs: null,
  isRecording: false,

  // Replay
  replayRunning: false,
  replayPauseFlag: false,
  replayTimerId: null,

  // Debounce para snapshot automático no undo stack
  snapshotTimer: null,
  lastSnapshotValue: '',
};

// ─── Elementos DOM ──────────────────────────────────────────────────────────────

const editor         = document.getElementById('editor');
const wordCount      = document.getElementById('word-count');
const charCount      = document.getElementById('char-count');
const statusDot      = document.getElementById('status-dot');
const statusText     = document.getElementById('status-text');
const toastContainer = document.getElementById('toast-container');

const btnUndo    = document.getElementById('btn-undo');
const btnRedo    = document.getElementById('btn-redo');
const btnSave    = document.getElementById('btn-save');
const btnBackup  = document.getElementById('btn-backup');
const btnHistory = document.getElementById('btn-history');

// Modal de histórico
const historyOverlay   = document.getElementById('history-overlay');
const replayArea       = document.getElementById('replay-area');
const replayBar        = document.getElementById('replay-bar');
const replayTimeEl     = document.getElementById('replay-time');
const replayTotalEl    = document.getElementById('replay-total');
const btnReplayPlay    = document.getElementById('btn-replay-play');
const btnReplayPause   = document.getElementById('btn-replay-pause');
const btnReplayStop    = document.getElementById('btn-replay-stop');
const btnCloseHistory  = document.getElementById('close-history');
const speedSelect      = document.getElementById('speed-select');

// ─── Toast / Notificações ───────────────────────────────────────────────────────

function showToast(message, type = 'info', icon = '✏️') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="t-icon">${icon}</span>${message}`;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('fade-out');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  }, 2800);
}

// ─── Contador de palavras/caracteres ────────────────────────────────────────────

function updateMeta() {
  const text = editor.value;
  const chars = text.length;
  const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
  charCount.textContent = `${chars} caractere${chars !== 1 ? 's' : ''}`;
  wordCount.textContent = `${words} palavra${words !== 1 ? 's' : ''}`;
}

// ─── Status (salvo / não salvo) ─────────────────────────────────────────────────

function setUnsaved() {
  state.isSaved = false;
  statusDot.className = 'unsaved';
  statusText.textContent = 'Não salvo';
}

function setSaved() {
  state.isSaved = true;
  statusDot.className = 'saved';
  statusText.textContent = 'Salvo';
}

// ─── Undo / Redo ────────────────────────────────────────────────────────────────

function pushUndo(value) {
  // Evita duplicatas consecutivas
  if (state.undoStack.length > 0 && state.undoStack[state.undoStack.length - 1] === value) return;
  state.undoStack.push(value);
  if (state.undoStack.length > 200) state.undoStack.shift();
  state.redoStack = [];
  updateButtonStates();
}

function undo() {
  if (state.undoStack.length < 2) {
    showToast('Nada para desfazer.', 'warning', '↩️');
    return;
  }
  const current = state.undoStack.pop();
  state.redoStack.push(current);
  const prev = state.undoStack[state.undoStack.length - 1];
  editor.value = prev;
  updateMeta();
  setUnsaved();
  updateButtonStates();
  showToast('Ação desfeita.', 'info', '↩️');
}

function redo() {
  if (state.redoStack.length === 0) {
    showToast('Nada para refazer.', 'warning', '↪️');
    return;
  }
  const next = state.redoStack.pop();
  state.undoStack.push(next);
  editor.value = next;
  updateMeta();
  setUnsaved();
  updateButtonStates();
  showToast('Ação refeita.', 'info', '↪️');
}

function updateButtonStates() {
  btnUndo.disabled = state.undoStack.length < 2;
  btnRedo.disabled = state.redoStack.length === 0;
  btnBackup.disabled = state.savedContent === '' && state.isSaved && editor.value === '';
}

// ─── Salvar ─────────────────────────────────────────────────────────────────────

function save() {
  state.savedContent = editor.value;
  setSaved();
  // Finaliza gravação atual e inicia nova
  finalizeRecording();
  showToast('Documento salvo com sucesso!', 'success', '💾');
  updateButtonStates();
}

// ─── Backup (reverter ao salvo) ──────────────────────────────────────────────────

function backup() {
  if (state.savedContent === '' && editor.value === '') {
    showToast('Nenhum ponto salvo disponível.', 'warning', '⚠️');
    return;
  }
  if (editor.value === state.savedContent) {
    showToast('Já está no ponto salvo.', 'info', '📌');
    return;
  }
  pushUndo(editor.value); // permite desfazer o backup
  editor.value = state.savedContent;
  setSaved();
  updateMeta();
  updateButtonStates();
  showToast('Revertido ao ponto salvo!', 'danger', '🔁');
}

// ─── Gravação do Histórico ───────────────────────────────────────────────────────

function startRecording() {
  state.recording = [];
  state.recordingStartTs = performance.now();
  state.isRecording = true;
  // Snapshot inicial
  addRecordingEntry(editor.value);
}

function addRecordingEntry(value) {
  if (!state.isRecording) return;
  const ts = performance.now() - state.recordingStartTs;
  state.recording.push({ value, ts });
}

function finalizeRecording() {
  if (!state.isRecording) return;
  // Adiciona snapshot final
  addRecordingEntry(editor.value);
  state.isRecording = false;
}

// ─── Replay do Histórico ─────────────────────────────────────────────────────────

function openHistoryModal() {
  if (state.recording.length === 0 && !state.isRecording) {
    showToast('Nenhum histórico gravado. Salve primeiro!', 'warning', '📜');
    return;
  }

  // Prepara os dados de replay (cópia da gravação atual)
  const entries = state.recording.length > 0
    ? [...state.recording]
    : [{ value: '', ts: 0 }];

  const totalMs = entries[entries.length - 1].ts || 1;
  const totalSec = (totalMs / 1000).toFixed(1);

  replayTotalEl.textContent = formatTime(totalMs);
  replayTimeEl.textContent = '0:00';
  replayBar.style.width = '0%';
  replayArea.value = entries[0]?.value || '';
  btnReplayPlay.disabled = false;
  btnReplayPause.disabled = true;
  btnReplayStop.disabled = true;

  historyOverlay.classList.add('active');
  showToast('Histórico aberto — pressione Play para reproduzir.', 'info', '📜');

  // Guarda referência aos dados para replay
  historyOverlay._replayEntries = entries;
  historyOverlay._totalMs = totalMs;
}

function closeHistoryModal() {
  stopReplay();
  historyOverlay.classList.remove('active');
}

function formatTime(ms) {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

async function startReplay() {
  const entries = historyOverlay._replayEntries;
  if (!entries || entries.length === 0) return;

  const speed = parseFloat(speedSelect.value) || 1;
  state.replayRunning = true;
  state.replayPauseFlag = false;

  btnReplayPlay.disabled = true;
  btnReplayPause.disabled = false;
  btnReplayStop.disabled = false;

  replayArea.value = entries[0].value;

  const totalMs = historyOverlay._totalMs;

  for (let i = 1; i < entries.length; i++) {
    if (!state.replayRunning) break;

    // Aguarda pausa
    while (state.replayPauseFlag && state.replayRunning) {
      await sleep(50);
    }
    if (!state.replayRunning) break;

    const entry = entries[i];
    const prev  = entries[i - 1];
    const delay = Math.max(0, (entry.ts - prev.ts) / speed);

    await sleep(delay);

    if (!state.replayRunning) break;

    replayArea.value = entry.value;

    // Scroll automático
    replayArea.scrollTop = replayArea.scrollHeight;

    // Atualiza barra
    const progress = (entry.ts / totalMs) * 100;
    replayBar.style.width = `${Math.min(progress, 100)}%`;
    replayTimeEl.textContent = formatTime(entry.ts);
  }

  if (state.replayRunning) {
    // Finalizou normalmente
    replayBar.style.width = '100%';
    replayTimeEl.textContent = formatTime(totalMs);
    finishReplay();
    showToast('Reprodução concluída!', 'success', '✅');
  }
}

function pauseReplay() {
  if (!state.replayRunning) return;
  state.replayPauseFlag = !state.replayPauseFlag;
  if (state.replayPauseFlag) {
    btnReplayPause.textContent = '▶ Continuar';
    showToast('Reprodução pausada.', 'warning', '⏸️');
  } else {
    btnReplayPause.textContent = '⏸ Pausar';
    showToast('Reprodução retomada.', 'info', '▶️');
  }
}

function stopReplay() {
  state.replayRunning = false;
  state.replayPauseFlag = false;
  finishReplay();
}

function finishReplay() {
  state.replayRunning = false;
  state.replayPauseFlag = false;
  btnReplayPlay.disabled = false;
  btnReplayPause.disabled = true;
  btnReplayPause.textContent = '⏸ Pausar';
  btnReplayStop.disabled = true;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ─── Input do Editor ────────────────────────────────────────────────────────────

let lastInputValue = '';

editor.addEventListener('input', () => {
  const value = editor.value;
  updateMeta();
  setUnsaved();

  // Snapshot para undo (debounced a cada 400ms de inatividade)
  clearTimeout(state.snapshotTimer);
  state.snapshotTimer = setTimeout(() => {
    pushUndo(value);
  }, 400);

  // Gravação do histórico — registro a cada mudança real
  if (state.isRecording) {
    addRecordingEntry(value);
  }

  lastInputValue = value;
});

// Captura teclas especiais para gravação mais fiel
editor.addEventListener('keydown', (e) => {
  // Atalhos de teclado
  if (e.ctrlKey && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
  if (e.ctrlKey && e.key === 'z' && e.shiftKey)  { e.preventDefault(); redo(); }
  if (e.ctrlKey && e.key === 'y')                 { e.preventDefault(); redo(); }
  if (e.ctrlKey && e.key === 's')                 { e.preventDefault(); save(); }
});

// ─── Eventos dos Botões ─────────────────────────────────────────────────────────

btnUndo.addEventListener('click', undo);
btnRedo.addEventListener('click', redo);
btnSave.addEventListener('click', save);
btnBackup.addEventListener('click', backup);
btnHistory.addEventListener('click', openHistoryModal);

btnReplayPlay.addEventListener('click', startReplay);
btnReplayPause.addEventListener('click', pauseReplay);
btnReplayStop.addEventListener('click', () => {
  stopReplay();
  showToast('Reprodução interrompida.', 'warning', '⏹️');
});
btnCloseHistory.addEventListener('click', closeHistoryModal);

historyOverlay.addEventListener('click', (e) => {
  if (e.target === historyOverlay) closeHistoryModal();
});

// ─── Inicialização ───────────────────────────────────────────────────────────────

function init() {
  // Estado inicial da pilha de undo
  state.undoStack.push('');
  state.lastSnapshotValue = '';

  updateMeta();
  setSaved();
  updateButtonStates();
  startRecording();

  showToast('Editor pronto. Comece a digitar!', 'info', '✏️');
}

init();

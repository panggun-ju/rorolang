import { RoroInterpreter } from './interpreter.js';

// Audio Context
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
const buffers = {};
const uploadedBuffers = {}; // 업로드된 파일 저장 (전역에서 접근 가능하도록 상단에 선언)
const activeSources = []; // 현재 재생 중인 소스 추적

// Default duration if buffer not found (seconds)
const DEFAULT_DURATION = 0.5;

// Load sound files
async function loadSound(name) {
    try {
        const response = await fetch(`sounds/${name}.WAV`);
        if (response.ok) {
            const arrayBuffer = await response.arrayBuffer();
            buffers[name] = await audioCtx.decodeAudioData(arrayBuffer);
        } else {
            console.warn(`[Audio Load Fail] ${name}.WAV not found. Using default duration.`);
        }
    } catch (e) {
        console.warn(`[Audio Load Error] ${name}.WAV error.`);
    }
}

// Play synth beep (fallback)
function playSynth(name) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    
    // Hash name to frequency
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const freq = Math.abs(hash) % 400 + 300;
    
    osc.frequency.value = freq;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.066);
    osc.stop(audioCtx.currentTime + 0.066);
}

// Play sound with time-stretching (1.5x speed, original pitch)
function playSound(name) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    
    if (buffers[name]) {
        const source = audioCtx.createBufferSource();
        source.buffer = buffers[name];
        source.playbackRate.value = 1.5; // 1.5배속 재생
        source.detune.value = -702; 
        source.connect(audioCtx.destination);
        activeSources.push(source);
        source.onended = () => {
            const idx = activeSources.indexOf(source);
            if (idx > -1) activeSources.splice(idx, 1);
        };
        source.start();
    } else if (uploadedBuffers[name]) {
        playUploadedSample(name);
    } else {
        playSynth(name);
    }
}

// Synth Drum Machine
let nextDrumTime = 0;
let drumIntervalId = null;
let beatIndex = 0;

function playDrumSynth(type, time) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'kick') {
        osc.frequency.setValueAtTime(150, time);
        osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.5);
        gain.gain.setValueAtTime(1, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.5);
        osc.start(time);
        osc.stop(time + 0.5);
    } else if (type === 'snare') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(250, time);
        gain.gain.setValueAtTime(0.7, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.2);
        osc.start(time);
        osc.stop(time + 0.2);
    } else if (type === 'hihat') {
        const bufferSize = audioCtx.sampleRate * 0.05;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 7000;
        const hg = audioCtx.createGain();
        hg.gain.setValueAtTime(0.3, time);
        hg.gain.exponentialRampToValueAtTime(0.01, time + 0.05);
        noise.connect(filter).connect(hg).connect(audioCtx.destination);
        noise.start(time);
    }
}

function scheduleDrums() {
    const bpm = parseInt(document.getElementById('bpmInput').value) || 120;
    const secondsPer16th = (60.0 / bpm) / 4;
    while (nextDrumTime < audioCtx.currentTime + 0.1) {
        if (document.getElementById('drumCheck').checked) {
            playDrumSynth('hihat', nextDrumTime);
            if (beatIndex === 0 || beatIndex === 8) playDrumSynth('kick', nextDrumTime);
            if (beatIndex === 4 || beatIndex === 12) playDrumSynth('snare', nextDrumTime);
        }
        nextDrumTime += secondsPer16th;
        beatIndex = (beatIndex + 1) % 16;
    }
    drumIntervalId = requestAnimationFrame(scheduleDrums);
}

// UI State
let isPlaying = false;
let playheadX = 0;
let lastTime = 0;
let allBlocks = [];
let roroEngine = null;
let executionTrace = [];
let tracePointer = 0;

let selectedBlocks = new Set();
let isAreaSelecting = false;
let selectionBox = null;
let selectionStart = { x: 0, y: 0 };

let zoomLevel = 100;
const TRACK_LABEL_WIDTH = 120; 
const getPixelsPerSecond = () => (parseInt(document.getElementById('bpmInput').value) / 60) * zoomLevel;

const playBtn = document.getElementById('playBtn');
const stopBtn = document.getElementById('stopBtn');
const playhead = document.getElementById('playhead');
const consoleText = document.getElementById('consoleText');
const tracks = document.querySelectorAll('.track-content');
const templates = document.querySelectorAll('.sound-block-template');
const timelineGrid = document.getElementById('timelineGrid');
const zoomInput = document.getElementById('zoomInput');

function printLog(text, isCode = false) {
    const div = document.createElement('div');
    div.className = 'console-line ' + (isCode ? 'code' : 'output');
    div.textContent = text;
    consoleText.appendChild(div);
    consoleText.parentElement.scrollTop = consoleText.parentElement.scrollHeight;
}

function updateTimelineGrid() {
    const bpm = parseInt(document.getElementById('bpmInput').value) || 120;
    const pps = getPixelsPerSecond();
    const beatWidth = (60 / bpm) * pps;
    timelineGrid.style.left = `${TRACK_LABEL_WIDTH}px`;
    playhead.style.left = `${TRACK_LABEL_WIDTH}px`;
    timelineGrid.style.backgroundImage = `repeating-linear-gradient(to right, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1px, transparent 1px, transparent ${beatWidth}px)`;
    updateRuler(bpm, pps, 60/bpm);
}

function updateRuler(bpm, pps, beatDuration) {
    const barDuration = beatDuration * 4;
    let ruler = document.querySelector('.timeline-ruler');
    if (!ruler) {
        ruler = document.createElement('div');
        ruler.className = 'timeline-ruler';
        document.getElementById('timelineArea').insertBefore(ruler, document.getElementById('timelineArea').firstChild);
    }
    ruler.innerHTML = '';
    const numBars = 50; 
    for (let bar = 0; bar < numBars; bar++) {
        const barLeft = bar * barDuration * pps;
        const barMarker = document.createElement('div');
        barMarker.className = 'bar-marker';
        barMarker.style.left = `${barLeft}px`;
        const label = document.createElement('div');
        label.className = 'bar-label';
        label.textContent = bar + 1;
        barMarker.appendChild(label);
        ruler.appendChild(barMarker);
        for (let beat = 1; beat < 4; beat++) {
            const bLeft = (bar * barDuration + beat * beatDuration) * pps;
            const bMarker = document.createElement('div');
            bMarker.className = 'beat-marker';
            bMarker.style.left = `${bLeft}px`;
            ruler.appendChild(bMarker);
        }
    }
}

function getDuration(type) {
    if (buffers[type]) return buffers[type].duration / 1.5;
    if (uploadedBuffers[type]) return uploadedBuffers[type].duration / 1.5;
    return DEFAULT_DURATION / 1.5;
}

function updateAllBlocksWidth() {
    const pps = getPixelsPerSecond();
    document.querySelectorAll('.sound-block').forEach(block => {
        const duration = parseFloat(block.dataset.duration);
        const startTime = parseFloat(block.dataset.time);
        block.style.width = `${Math.max(20, duration * pps)}px`;
        block.style.left = `${startTime * pps}px`;
    });
    updateTimelineGrid();
}

zoomInput.addEventListener('input', (e) => {
    zoomLevel = parseInt(e.target.value);
    updateAllBlocksWidth();
});

document.getElementById('bpmInput').addEventListener('input', () => {
    updateAllBlocksWidth();
});

let draggingTemplate = null;
let ghostBlock = null;

templates.forEach(template => {
    template.addEventListener('dragstart', (e) => {
        draggingTemplate = { type: template.dataset.type };
        ghostBlock = document.createElement('div');
        ghostBlock.className = 'sound-block ghost-block';
        ghostBlock.textContent = draggingTemplate.type;
        ghostBlock.style.width = `${getDuration(draggingTemplate.type) * getPixelsPerSecond()}px`;
        ghostBlock.style.display = 'none';
        document.body.appendChild(ghostBlock);
    });
    template.addEventListener('dragend', () => { if (ghostBlock) { ghostBlock.remove(); ghostBlock = null; } });
});

tracks.forEach(track => {
    track.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (ghostBlock) {
            const rect = track.getBoundingClientRect();
            const pps = getPixelsPerSecond();
            const snap = (60 / (parseInt(document.getElementById('bpmInput').value)||120)) / 4;
            let time = (e.clientX - rect.left) / pps;
            time = Math.round(time / snap) * snap;
            ghostBlock.style.display = 'flex';
            ghostBlock.style.left = `${rect.left + time * pps}px`;
            ghostBlock.style.top = `${rect.top + 10}px`;
        }
    });
    track.addEventListener('drop', (e) => {
        e.preventDefault();
        if (draggingTemplate) {
            const rect = track.getBoundingClientRect();
            const pps = getPixelsPerSecond();
            const snap = (60 / (parseInt(document.getElementById('bpmInput').value)||120)) / 4;
            let time = Math.max(0, Math.round(((e.clientX - rect.left) / pps) / snap) * snap);
            createBlock(track, draggingTemplate.type, time);
        }
        draggingTemplate = null;
        if (ghostBlock) ghostBlock.remove();
    });
});

function createBlock(track, type, time, customDuration = null) {
    const block = document.createElement('div');
    block.className = 'sound-block';
    if (track.id === 'track1') block.classList.add('code-track');
    if (type.startsWith('upload_')) block.classList.add('uploaded-block');
    
    const duration = customDuration || getDuration(type);
    block.dataset.type = type;
    block.dataset.time = time;
    block.dataset.duration = duration;
    block.textContent = type.substring(0, 10);
    
    const pps = getPixelsPerSecond();
    block.style.left = `${time * pps}px`;
    block.style.width = `${Math.max(20, duration * pps)}px`;
    
    const resizeHandle = document.createElement('div');
    resizeHandle.className = 'block-resize-handle';
    block.appendChild(resizeHandle);
    
    let isResizing = false;
    let resizeStartX = 0;
    let resizeStartWidth = 0;
    
    resizeHandle.addEventListener('mousedown', (e) => {
        e.stopPropagation(); e.preventDefault();
        isResizing = true; resizeStartX = e.clientX;
        resizeStartWidth = parseFloat(block.style.width);
        block.classList.add('resizing');
    });
    
    let isDragging = false;
    let startX = 0, startY = 0;
    let initialPositions = new Map();
    let originalTrack = track;
    let dragGhost = null;

    function updateSelectionVisuals() {
        document.querySelectorAll('.sound-block').forEach(b => {
            b.style.boxShadow = selectedBlocks.has(b) ? '0 0 0 2px var(--accent-primary), 0 4px 12px rgba(0,0,0,0.3)' : '';
        });
    }

    block.addEventListener('mousedown', (e) => {
        if (isResizing || e.button !== 0) return;
        
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault(); e.stopPropagation();
            if (selectedBlocks.has(block)) selectedBlocks.delete(block);
            else selectedBlocks.add(block);
            updateSelectionVisuals();
            return;
        }

        if (!selectedBlocks.has(block)) {
            selectedBlocks.forEach(b => b.style.boxShadow = '');
            selectedBlocks.clear();
            selectedBlocks.add(block);
            updateSelectionVisuals();
        }
        
        if (e.altKey) {
            const newSelection = new Set();
            selectedBlocks.forEach(sb => {
                const clone = createBlock(sb.parentElement, sb.dataset.type, parseFloat(sb.dataset.time), parseFloat(sb.dataset.duration));
                if (sb.classList.contains('code-track')) clone.classList.add('code-track');
                sb.style.boxShadow = '';
                newSelection.add(clone);
            });
            selectedBlocks = newSelection;
            updateSelectionVisuals();
        }

        isDragging = true; startX = e.clientX; startY = e.clientY;
        originalTrack = track;
        initialPositions.clear();
        selectedBlocks.forEach(sb => initialPositions.set(sb, parseFloat(sb.style.left)));
        
        e.stopPropagation(); e.preventDefault();
        
        dragGhost = document.createElement('div');
        dragGhost.style.position = 'fixed'; dragGhost.style.pointerEvents = 'none'; dragGhost.style.zIndex = '9999';
        selectedBlocks.forEach(sb => {
            const g = sb.cloneNode(true);
            const r = sb.getBoundingClientRect();
            g.style.position = 'absolute'; g.style.left = `${r.left}px`; g.style.top = `${r.top}px`;
            g.style.width = sb.style.width; g.style.opacity = '0.4';
            dragGhost.appendChild(g);
        });
        document.body.appendChild(dragGhost);
    });

    window.addEventListener('mousemove', (e) => {
        const pps = getPixelsPerSecond();
        const snap = (60 / (parseInt(document.getElementById('bpmInput').value)||120)) / 4;

        if (isResizing) {
            let nWidth = Math.max(20, resizeStartWidth + (e.clientX - resizeStartX));
            let nDur = Math.round((nWidth / pps) / snap) * snap;
            block.style.width = `${nDur * pps}px`;
            block.dataset.duration = nDur;
            return;
        }
        
        if (!isDragging) return;
        const dx = e.clientX - startX;
        if (dragGhost) dragGhost.style.transform = `translate(${dx}px, ${e.clientY - startY}px)`;
        
        selectedBlocks.forEach(sb => {
            let nLeft = Math.max(0, Math.round(((initialPositions.get(sb) + dx) / pps) / snap) * snap * pps);
            sb.style.left = `${nLeft}px`;
            sb.dataset.time = nLeft / pps;
        });

        const tracks = document.querySelectorAll('.track-content');
        tracks.forEach(t => {
            const r = t.getBoundingClientRect();
            t.style.backgroundColor = (e.clientY >= r.top && e.clientY <= r.bottom) ? 'rgba(167, 139, 250, 0.1)' : '';
        });
    });

    window.addEventListener('mouseup', (e) => {
        if (isDragging) {
            isDragging = false;
            if (dragGhost) { dragGhost.remove(); dragGhost = null; }
            const tracks = document.querySelectorAll('.track-content');
            let target = null;
            tracks.forEach(t => {
                const r = t.getBoundingClientRect();
                if (e.clientY >= r.top && e.clientY <= r.bottom) target = t;
                t.style.backgroundColor = '';
            });
            if (target && target !== originalTrack) {
                selectedBlocks.forEach(sb => {
                    target.appendChild(sb);
                    if (target.id === 'track1') sb.classList.add('code-track');
                    else sb.classList.remove('code-track');
                });
            }
        }
        if (isResizing) { isResizing = false; block.classList.remove('resizing'); }
    });
    
    block.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
        const menu = document.createElement('div');
        menu.className = 'block-context-menu';
        menu.style.cssText = `position: fixed; left: ${ev.clientX}px; top: ${ev.clientY}px; background: var(--bg-panel); border: 1px solid var(--border-bright); border-radius: 4px; z-index: 9999; padding: 4px 0; min-width: 120px;`;
        menu.innerHTML = `
            <div class="menu-item duplicate" style="padding: 8px 16px; cursor: pointer; font-size: 12px; color: var(--text-main);">👯 복제 (Ctrl+D)</div>
            <div class="menu-item split" style="padding: 8px 16px; cursor: pointer; font-size: 12px; color: var(--text-main);">✂️ 자르기 (Alt+Click)</div>
            <div class="menu-item delete" style="padding: 8px 16px; cursor: pointer; font-size: 12px; color: var(--accent-danger);">🗑️ 삭제 (Del)</div>
        `;
        menu.querySelector('.duplicate').onclick = () => { duplicateBlocks(); menu.remove(); };
        menu.querySelector('.split').onclick = () => { splitBlock(block); menu.remove(); };
        menu.querySelector('.delete').onclick = () => { selectedBlocks.forEach(b => b.remove()); selectedBlocks.clear(); menu.remove(); };
        document.body.appendChild(menu);
        setTimeout(() => { const fn = (e) => { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', fn); } }; document.addEventListener('click', fn); }, 10);
    });

    track.appendChild(block);
    return block;
}

function duplicateBlocks() {
    if (selectedBlocks.size === 0) return;
    const sorted = Array.from(selectedBlocks).sort((a,b) => parseFloat(a.dataset.time) - parseFloat(b.dataset.time));
    const minT = parseFloat(sorted[0].dataset.time);
    const maxT = Math.max(...sorted.map(s => parseFloat(s.dataset.time) + parseFloat(s.dataset.duration)));
    const offset = maxT - minT;
    const nextSel = new Set();
    selectedBlocks.forEach(b => b.style.boxShadow = '');
    sorted.forEach(b => {
        const c = createBlock(b.parentElement, b.dataset.type, parseFloat(b.dataset.time) + offset, parseFloat(b.dataset.duration));
        if (b.classList.contains('code-track')) c.classList.add('code-track');
        nextSel.add(c);
        c.style.boxShadow = '0 0 0 2px var(--accent-primary), 0 4px 12px rgba(0,0,0,0.3)';
    });
    selectedBlocks = nextSel;
}

playBtn.addEventListener('click', async () => {
    if (isPlaying) { stopPlayback(); return; }
    consoleText.innerHTML = '';
    printLog('--- 실행 시작 ---', true);
    if (audioCtx.state === 'suspended') audioCtx.resume();
    nextDrumTime = audioCtx.currentTime + 0.1; beatIndex = 0;
    if (document.getElementById('drumCheck').checked) scheduleDrums();
    const t1Nodes = Array.from(document.getElementById('track1').querySelectorAll('.sound-block')).sort((a,b) => parseFloat(a.dataset.time) - parseFloat(b.dataset.time));
    const tokens = t1Nodes.map(n => n.dataset.type);
    if (tokens.length > 0) printLog(`[Parsed Code] ${tokens.join(' ')}`, true);
    roroEngine = new RoroInterpreter((msg) => printLog(msg));
    executionTrace = await roroEngine.run(tokens);
    tracePointer = 0;
    allBlocks = Array.from(document.querySelectorAll('.sound-block')).map(n => ({ type: n.dataset.type, time: parseFloat(n.dataset.time), el: n })).sort((a,b) => a.time - b.time);
    allBlocks.forEach(b => delete b.el.dataset.played);
    isPlaying = true; playhead.style.display = 'block'; playheadX = 0; lastTime = performance.now();
    playBtn.innerHTML = '⏸ 일시정지 (Space)';
    requestAnimationFrame(updatePlayhead);
});

stopBtn.addEventListener('click', () => { stopPlayback(); playheadX = 0; playhead.style.transform = `translateX(0px)`; playhead.style.display = 'none'; });

document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyD') { e.preventDefault(); duplicateBlocks(); }
    if (e.code === 'Delete' || e.code === 'Backspace') { selectedBlocks.forEach(b => b.remove()); selectedBlocks.clear(); }
    if (e.code === 'Space' && e.target.tagName !== 'INPUT') { e.preventDefault(); if (isPlaying) stopPlayback(); else playBtn.click(); }
});

playhead.addEventListener('mousedown', (e) => { if (e.button !== 0) return; isDraggingPlayhead = true; e.preventDefault(); });
document.addEventListener('mousemove', (e) => {
    if (!isDraggingPlayhead) return;
    const r = document.getElementById('timelineArea').getBoundingClientRect();
    playheadX = Math.max(0, e.clientX - r.left - TRACK_LABEL_WIDTH + document.getElementById('timelineArea').scrollLeft);
    playhead.style.transform = `translateX(${playheadX}px)`;
    if (!isPlaying) playhead.style.display = 'block';
});
document.addEventListener('mouseup', () => { isDraggingPlayhead = false; });

tracks.forEach(track => {
    track.addEventListener('mousedown', (e) => {
        if (e.target.classList.contains('sound-block') || !e.shiftKey) return;
        e.preventDefault(); isAreaSelecting = true;
        const r = track.getBoundingClientRect();
        selectionStart = { x: e.clientX - r.left + document.getElementById('timelineArea').scrollLeft, y: e.clientY - r.top };
        selectionBox = document.createElement('div');
        selectionBox.style.cssText = `position: absolute; border: 1px dashed var(--accent-primary); background: rgba(167, 139, 250, 0.2); pointer-events: none; z-index: 100; left: ${selectionStart.x}px; top: ${selectionStart.y}px;`;
        track.appendChild(selectionBox);
        selectedBlocks.forEach(b => b.style.boxShadow = ''); selectedBlocks.clear();
    });
    track.addEventListener('mousemove', (e) => {
        if (!isAreaSelecting || !selectionBox) return;
        const r = track.getBoundingClientRect();
        const curX = e.clientX - r.left + document.getElementById('timelineArea').scrollLeft;
        const curY = e.clientY - r.top;
        selectionBox.style.left = `${Math.min(selectionStart.x, curX)}px`;
        selectionBox.style.top = `${Math.min(selectionStart.y, curY)}px`;
        selectionBox.style.width = `${Math.abs(curX - selectionStart.x)}px`;
        selectionBox.style.height = `${Math.abs(curY - selectionStart.y)}px`;
    });
    track.addEventListener('mouseup', (e) => {
        if (!isAreaSelecting) {
            if (e.target.classList.contains('sound-block')) return;
            if (!e.shiftKey && !e.ctrlKey) { selectedBlocks.forEach(b => b.style.boxShadow = ''); selectedBlocks.clear(); }
            const r = track.getBoundingClientRect();
            playheadX = Math.max(0, e.clientX - r.left + document.getElementById('timelineArea').scrollLeft);
            playhead.style.transform = `translateX(${playheadX}px)`; playhead.style.display = 'block';
            return;
        }
        isAreaSelecting = false;
        if (selectionBox) {
            const br = selectionBox.getBoundingClientRect();
            document.querySelectorAll('.sound-block').forEach(b => {
                const r = b.getBoundingClientRect();
                if (r.left < br.right && r.right > br.left && r.top < br.bottom && r.bottom > br.top) {
                    selectedBlocks.add(b); b.style.boxShadow = '0 0 0 2px var(--accent-primary), 0 4px 12px rgba(0,0,0,0.3)';
                }
            });
            selectionBox.remove(); selectionBox = null;
        }
    });
});

let isDraggingPlayhead = false;

function stopPlayback() {
    if (!isPlaying) return;
    isPlaying = false;
    if (drumIntervalId) cancelAnimationFrame(drumIntervalId);
    playBtn.innerHTML = '▶ 재생 (Space)';
    activeSources.forEach(s => { try { s.stop(); } catch(e){} });
    activeSources.length = 0;
    while (tracePointer < executionTrace.length) { printLog(executionTrace[tracePointer].msg); tracePointer++; }
}

function updatePlayhead(time) {
    if (!isPlaying) return;
    const pps = getPixelsPerSecond();
    const delta = (time - lastTime) / 1000;
    lastTime = time;
    playheadX += pps * delta;
    playhead.style.transform = `translateX(${playheadX}px)`;
    const tArea = document.getElementById('timelineArea');
    if (tArea) {
        const actX = playheadX + TRACK_LABEL_WIDTH;
        if (actX > tArea.scrollLeft + tArea.clientWidth * 0.75) tArea.scrollLeft = actX - tArea.clientWidth * 0.25;
    }
    const curT = playheadX / pps;
    const codeB = allBlocks.filter(b => b.el.classList.contains('code-track'));
    for (let i = 0; i < allBlocks.length; i++) {
        const b = allBlocks[i];
        if (!b.el.dataset.played && curT >= b.time) {
            playSound(b.type);
            if (b.el.classList.contains('code-track')) {
                const idx = codeB.indexOf(b);
                while (tracePointer < executionTrace.length && executionTrace[tracePointer].index <= idx) {
                    printLog(executionTrace[tracePointer].msg);
                    tracePointer++;
                }
            }
            b.el.dataset.played = 'true';
        }
    }
    const lastB = allBlocks[allBlocks.length-1];
    if (lastB && curT > lastB.time + getDuration(lastB.type) + 0.2) stopPlayback();
    else requestAnimationFrame(updatePlayhead);
}

function playUploadedSample(id, pitch = 0, speed = 1) {
    if (!uploadedBuffers[id]) return;
    const source = audioCtx.createBufferSource();
    const gain = audioCtx.createGain();
    source.buffer = uploadedBuffers[id].buffer;
    source.detune.value = pitch * 100;
    source.playbackRate.value = speed;
    source.connect(gain).connect(audioCtx.destination);
    activeSources.push(source);
    source.onended = () => { const idx = activeSources.indexOf(source); if (idx > -1) activeSources.splice(idx, 1); };
    const dur = uploadedBuffers[id].duration / speed;
    gain.gain.setValueAtTime(0.7, audioCtx.currentTime);
    const fStart = Math.max(0, dur - 0.1);
    if (fStart > 0) { gain.gain.setValueAtTime(0.7, audioCtx.currentTime + fStart); gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + dur); }
    source.start();
    printLog(`[업로드 재생] ${uploadedBuffers[id].name}`, false);
}

window.onload = () => {
    ['ob', 'yeoja', 'ingan', 'gangnam', 'sexy', 'ah', 'damn', 'girl', 'eee'].forEach(t => loadSound(t));
    updateTimelineGrid();
    initUploadSystem();
};

function initUploadSystem() {
    const dz = document.getElementById('dropzone');
    const fi = document.getElementById('audioUpload');
    dz.onclick = () => fi.click();
    fi.onchange = (e) => handleFiles(e.target.files);
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('dragover'); };
    dz.ondragleave = () => dz.classList.remove('dragover');
    dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('dragover'); handleFiles(e.dataTransfer.files); };
}

async function handleFiles(files) {
    for (const f of files) { if (f.type.startsWith('audio/') || f.name.endsWith('.wav')) await loadUploadedFile(f); }
}

async function loadUploadedFile(file) {
    const id = 'upload_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
    try {
        const ab = await file.arrayBuffer();
        const ad = await audioCtx.decodeAudioData(ab);
        uploadedBuffers[id] = { buffer: ad, name: file.name.replace(/\.[^/.]+$/, ''), duration: ad.duration };
        addUploadedSampleToUI(id, file.name);
        createUploadedSampleTemplate(id, file.name);
        printLog(`[업로드 완료] ${file.name}`, true);
    } catch (e) { printLog(`[업로드 실패] ${file.name}`, true); }
}

function addUploadedSampleToUI(id, name) {
    const c = document.getElementById('uploadedSamples');
    const i = document.createElement('div');
    i.className = 'sample-item';
    i.innerHTML = `<span class="sample-name">${name.substring(0, 12)}</span><button class="sample-delete" data-id="${id}">×</button>`;
    i.querySelector('.sample-delete').onclick = () => { delete uploadedBuffers[id]; i.remove(); const t = document.querySelector(`.sound-block-template[data-upload-id="${id}"]`); if (t) t.remove(); };
    c.appendChild(i);
}

function createUploadedSampleTemplate(id, name) {
    const sb = document.querySelector('.sidebar');
    const t = document.createElement('div');
    t.className = 'sound-block-template uploaded';
    t.draggable = true; t.dataset.type = id; t.dataset.uploadId = id;
    const sn = name.replace(/\.[^/.]+$/, '').substring(0, 8);
    t.innerHTML = `${sn} <span class="desc">Custom</span>`;
    t.addEventListener('dragstart', (e) => {
        draggingTemplate = { type: id };
        ghostBlock = document.createElement('div');
        ghostBlock.className = 'sound-block ghost-block uploaded-block';
        ghostBlock.textContent = sn;
        ghostBlock.style.width = '80px';
        document.body.appendChild(ghostBlock);
    });
    t.addEventListener('dragend', () => { if (ghostBlock) { ghostBlock.remove(); ghostBlock = null; } });
    sb.insertBefore(t, document.getElementById('uploadArea'));
}

function splitBlock(block, mouseEvent = null) {
    const r = block.getBoundingClientRect();
    const track = block.parentElement;
    const type = block.dataset.type;
    const startTime = parseFloat(block.dataset.time);
    const duration = parseFloat(block.dataset.duration);
    const pps = getPixelsPerSecond();
    let ratio = 0.5;
    if (mouseEvent) ratio = (mouseEvent.clientX - r.left) / r.width;
    const snap = (60 / (parseInt(document.getElementById('bpmInput').value)||120)) / 4;
    let lDur = Math.round((duration * ratio) / snap) * snap;
    let rDur = Math.round((duration * (1-ratio)) / snap) * snap;
    if (lDur < snap || rDur < snap) return;
    block.dataset.duration = lDur;
    block.style.width = `${lDur * pps}px`;
    const nb = createBlock(track, type, startTime + lDur, rDur);
    if (block.classList.contains('code-track')) nb.classList.add('code-track');
}

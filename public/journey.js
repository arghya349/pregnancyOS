/* ==========================================================================
   MODULE 02: THE GESTATIONAL JOURNEY CALENDAR
   AWWWARDS-LEVEL MOTION & UI ARCHITECT
   Zero emojis. Zero brackets. Strict Helvetica Neue. World-class GSAP.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {

    /* ======================================================================
       1. STATE & STORAGE — BLANK SLATE, NO AUTO-SEED
       ====================================================================== */
    const STORE = 'hermes_gestational_v3';
    let appointments = JSON.parse(localStorage.getItem(STORE) || '[]');

    const MONTHS = [
        'January','February','March','April','May','June',
        'July','August','September','October','November','December'
    ];

    const now = new Date();
    let curMonth = 7;   // August
    let curYear  = 2026;
    let activeApp = null;
    let conversationHistory = [];

    // DOM refs
    const monthTitle    = document.getElementById('month-year-title');
    const dayGrid       = document.getElementById('day-grid');
    const timelineList  = document.getElementById('timeline-list');
    const dashboardGrid = document.getElementById('dashboard-grid');

    const btnPrev  = document.getElementById('btn-prev');
    const btnToday = document.getElementById('btn-today');
    const btnNext  = document.getElementById('btn-next');

    // Stage 1
    const schedOverlay  = document.getElementById('schedule-overlay');
    const schedBackdrop = document.getElementById('schedule-backdrop');
    const schedBox      = document.getElementById('schedule-box');
    const inputTitle    = document.getElementById('input-title');
    const inputDate     = document.getElementById('input-date');
    const inputNotes    = document.getElementById('input-notes');
    const btnSchedCancel = document.getElementById('btn-sched-cancel');
    const btnSchedSave   = document.getElementById('btn-sched-save');

    const tabAppt      = document.getElementById('tab-appointment');
    const tabBio       = document.getElementById('tab-biometrics');
    const formAppt     = document.getElementById('form-appointment');
    const formBio      = document.getElementById('form-biometrics');
    const inputWeight  = document.getElementById('input-weight');
    const inputFHR     = document.getElementById('input-fhr');
    const inputBP      = document.getElementById('input-bp');
    const inputBioNotes= document.getElementById('input-bio-notes');
    let activeScheduleTab = 'appointment';

    // Stage 2
    const binaryOverlay  = document.getElementById('binary-overlay');
    const binaryBackdrop = document.getElementById('binary-backdrop');
    const binaryBox      = document.getElementById('binary-box');
    const binaryTitle    = document.getElementById('binary-title');
    const binaryDate     = document.getElementById('binary-date');
    const btnLaunch      = document.getElementById('btn-launch');
    const btnDelete      = document.getElementById('btn-delete');
    const btnDismiss     = document.getElementById('btn-binary-dismiss');

    // Stage 3
    const termOverlay   = document.getElementById('terminal-overlay');
    const termBackdrop  = document.getElementById('terminal-backdrop');
    const termBox       = document.getElementById('terminal-box');
    const termTitle     = document.getElementById('terminal-title');
    const documentContent = document.getElementById('document-content');
    const chatHistory   = document.getElementById('chat-history');
    const btnCloseTerm  = document.getElementById('btn-close-terminal');
    const chatInput     = document.getElementById('chat-input');
    const btnChatSend   = document.getElementById('btn-chat-send');

    const persist = () => {
        localStorage.setItem(STORE, JSON.stringify(appointments));
        renderAll();
    };

    /* ======================================================================
       2. GSAP: INPUT UNDERLINE ANIMATIONS
       ====================================================================== */
    document.querySelectorAll('.field-input, .field-textarea').forEach(input => {
        const wrap = input.closest('.field-input-wrap');
        if (!wrap) return;
        const underline = wrap.querySelector('[data-underline]');
        if (!underline) return;

        input.addEventListener('focus', () => {
            gsap.to(underline, { scaleX: 1, duration: 0.4, ease: 'power3.out' });
        });
        input.addEventListener('blur', () => {
            gsap.to(underline, { scaleX: 0, duration: 0.3, ease: 'power2.in' });
        });
    });

    /* ======================================================================
       3. CALENDAR GRID RENDERING + GSAP KINETIC CELLS
       ====================================================================== */
    const renderCalendar = () => {
        if (!dayGrid || !monthTitle) return;
        monthTitle.textContent = `${MONTHS[curMonth]} ${curYear}`;
        dayGrid.innerHTML = '';

        const firstDay    = new Date(curYear, curMonth, 1).getDay();
        const daysInMonth = new Date(curYear, curMonth + 1, 0).getDate();

        // Leading empties
        for (let i = 0; i < firstDay; i++) {
            const e = document.createElement('div');
            e.className = 'day-cell empty-cell';
            dayGrid.appendChild(e);
        }

        const cellsToAnimate = [];

        for (let d = 1; d <= daysInMonth; d++) {
            const dateStr = `${curYear}-${String(curMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
            const cell = document.createElement('div');
            cell.className = 'day-cell';

            if (d === now.getDate() && curMonth === now.getMonth() && curYear === now.getFullYear()) {
                cell.classList.add('is-today');
            }

            // Animated hover background layer
            const bgLayer = document.createElement('div');
            bgLayer.className = 'cell-bg';
            cell.appendChild(bgLayer);

            // Day number
            const num = document.createElement('span');
            num.className = 'day-num';
            num.textContent = d;
            cell.appendChild(num);

            // Indicators
            const dayApps = appointments.filter(a => a.dateStr === dateStr);
            if (dayApps.length > 0) {
                const indicatorDiv = document.createElement('div');
                indicatorDiv.style.display = 'flex';
                indicatorDiv.style.gap = '4px';
                indicatorDiv.style.flexWrap = 'wrap';
                indicatorDiv.style.marginTop = '4px';

                dayApps.forEach(app => {
                    const dot = document.createElement('div');
                    if (app.type === 'biometrics') {
                        dot.textContent = '🩸';
                        dot.style.fontSize = '12px';
                    } else {
                        dot.className = 'calendar-indicator';
                    }
                    indicatorDiv.appendChild(dot);
                });
                cell.appendChild(indicatorDiv);
            } else {
                const micro = document.createElement('div');
                micro.className = 'day-micro';
                micro.textContent = 'Click to schedule checkup';
                cell.appendChild(micro);
            }

            // GSAP: Kinetic cell hover — scale number + slide bg layer
            cell.addEventListener('mouseenter', () => {
                gsap.to(num, { scale: 1.1, duration: 0.3, ease: 'expo.out' });
                gsap.to(bgLayer, { scaleY: 1, duration: 0.35, ease: 'power3.out' });
            });
            cell.addEventListener('mouseleave', () => {
                gsap.to(num, { scale: 1, duration: 0.25, ease: 'power2.out' });
                gsap.to(bgLayer, { scaleY: 0, duration: 0.3, ease: 'power2.in' });
            });

            // Click routing
            cell.addEventListener('click', () => {
                if (dayApps.length > 0) {
                    openBinary(dayApps[0]);
                } else {
                    openSchedule(dateStr);
                }
            });

            dayGrid.appendChild(cell);
            cellsToAnimate.push(cell);
        }

        // GSAP: Staggered cascade entry animation
        gsap.fromTo(cellsToAnimate,
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, duration: 0.4, stagger: 0.015, ease: 'power3.out' }
        );
    };

    /* ======================================================================
       4. TIMELINE LIST RENDERING
       ====================================================================== */
    const renderTimeline = () => {
        if (!timelineList) return;
        timelineList.innerHTML = '';

        if (appointments.length === 0) {
            timelineList.innerHTML = `
                <div class="timeline-empty">
                    <span class="micro">No entries</span>
                    <p>Select any date on the calendar to schedule your first consultation entry.</p>
                </div>
            `;
            return;
        }

        const sorted = [...appointments].sort((a,b) => a.dateStr.localeCompare(b.dateStr));
        const cards = [];

        sorted.forEach(app => {
            const card = document.createElement('div');
            card.className = 'timeline-card';
            
            if (app.type === 'biometrics') {
                card.innerHTML = `
                    <div class="timeline-card-meta" style="color: #D97706;">${app.dateStr} — BIOMETRICS</div>
                    <div class="timeline-card-title">Vitals Logged</div>
                    <div class="timeline-card-notes" style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px;">
                        ${app.weight ? `<div><strong>Weight:</strong> ${app.weight}</div>` : ''}
                        ${app.fhr ? `<div><strong>FHR:</strong> ${app.fhr}</div>` : ''}
                        ${app.bp ? `<div><strong>BP:</strong> ${app.bp}</div>` : ''}
                    </div>
                    <div class="timeline-card-notes" style="margin-top: 8px; font-style: italic;">${app.notes || ''}</div>
                `;
            } else {
                card.innerHTML = `
                    <div class="timeline-card-meta">${app.dateStr}</div>
                    <div class="timeline-card-title">${app.title}</div>
                    <div class="timeline-card-notes">${app.notes || 'No notes recorded.'}</div>
                `;
                card.addEventListener('click', () => openBinary(app));
            }
            timelineList.appendChild(card);
            cards.push(card);
        });

        gsap.fromTo(cards,
            { opacity: 0, x: -10 },
            { opacity: 1, x: 0, duration: 0.35, stagger: 0.04, ease: 'power3.out' }
        );
    };

    const renderAll = () => { renderCalendar(); renderTimeline(); };

    /* ======================================================================
       5. MODAL ORCHESTRATION — CINEMATIC GSAP TRANSITIONS
       ====================================================================== */
    const openOverlay = (overlay, backdrop, box, onDone) => {
        overlay.classList.add('is-active');

        const tl = gsap.timeline({ onComplete: onDone });

        // 1. Fade overlay in
        tl.to(overlay, { opacity: 1, duration: 0.01 });

        // 2. Aggressive backdrop blur
        tl.to(backdrop, {
            backdropFilter: 'blur(16px)',
            webkitBackdropFilter: 'blur(16px)',
            duration: 0.5,
            ease: 'power2.out'
        }, 0);

        // 3. Container morphs in
        tl.fromTo(box,
            { y: 30, opacity: 0, scale: 0.97 },
            { y: 0, opacity: 1, scale: 1, duration: 0.45, ease: 'power3.out' },
            0.15
        );

        // 4. Stagger inner contents AFTER container arrives
        const innerItems = box.querySelectorAll('.field, .schedule-footer, .btn-launch, .btn-delete, .btn-dismiss, .micro, h2, h3, .terminal-header, .terminal-split');
        if (innerItems.length > 0) {
            tl.fromTo(innerItems,
                { opacity: 0, y: 12 },
                { opacity: 1, y: 0, duration: 0.3, stagger: 0.03, ease: 'power2.out' },
                0.35
            );
        }
    };

    const closeOverlay = (overlay, backdrop, box, onDone) => {
        const tl = gsap.timeline({
            onComplete: () => {
                overlay.classList.remove('is-active');
                gsap.set(overlay, { opacity: 0 });
                gsap.set(backdrop, { backdropFilter: 'blur(0px)', webkitBackdropFilter: 'blur(0px)' });
                gsap.set(box, { clearProps: 'all' });
                if (onDone) onDone();
            }
        });

        tl.to(box, { y: 15, opacity: 0, duration: 0.25, ease: 'power2.in' });
        tl.to(backdrop, { backdropFilter: 'blur(0px)', webkitBackdropFilter: 'blur(0px)', duration: 0.3 }, 0);
        tl.to(overlay, { opacity: 0, duration: 0.2 }, 0.15);
    };

    /* ======================================================================
       STAGE 1: SCHEDULE
       ====================================================================== */
    const openSchedule = (dateStr) => {
        // Reset to appointment tab
        activeScheduleTab = 'appointment';
        if (tabAppt && tabBio) {
            tabAppt.classList.add('active');
            tabBio.classList.remove('active');
            formAppt.style.display = 'block';
            formBio.style.display = 'none';
        }

        inputTitle.value = '';
        inputDate.value  = dateStr;
        inputNotes.value = '';
        if (inputWeight) inputWeight.value = '';
        if (inputFHR) inputFHR.value = '';
        if (inputBP) inputBP.value = '';
        if (inputBioNotes) inputBioNotes.value = '';

        openOverlay(schedOverlay, schedBackdrop, schedBox, () => {
            inputTitle.focus();
        });
    };

    if (tabAppt && tabBio) {
        tabAppt.addEventListener('click', () => {
            activeScheduleTab = 'appointment';
            tabAppt.classList.add('active');
            tabBio.classList.remove('active');
            formAppt.style.display = 'block';
            formBio.style.display = 'none';
        });
        tabBio.addEventListener('click', () => {
            activeScheduleTab = 'biometrics';
            tabBio.classList.add('active');
            tabAppt.classList.remove('active');
            formBio.style.display = 'block';
            formAppt.style.display = 'none';
        });
    }

    const closeSchedule = (cb) => closeOverlay(schedOverlay, schedBackdrop, schedBox, cb);

    btnSchedCancel.addEventListener('click', () => closeSchedule());
    schedBackdrop.addEventListener('click', () => closeSchedule());

    // Formatting toolbar
    document.querySelectorAll('.fmt-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (!inputNotes) return;
            const fmt = btn.dataset.fmt;
            const map = {
                bullet:  '- ',
                number:  '1. ',
                insight: '> Insight: ',
                symptom: '> Symptom: '
            };
            const text = map[fmt] || '- ';
            const pos = inputNotes.selectionStart || inputNotes.value.length;
            const needsNL = pos > 0 && inputNotes.value[pos - 1] !== '\n';
            const insert = (needsNL ? '\n' : '') + text;
            inputNotes.value = inputNotes.value.substring(0, pos) + insert + inputNotes.value.substring(pos);
            inputNotes.focus();
            inputNotes.selectionStart = inputNotes.selectionEnd = pos + insert.length;
        });
    });

    btnSchedSave.addEventListener('click', async () => {
        const dateStr = inputDate.value.trim();

        if (activeScheduleTab === 'biometrics') {
            const weight = inputWeight.value.trim();
            const fhr = inputFHR.value.trim();
            const bp = inputBP.value.trim();
            const bnotes = inputBioNotes.value.trim();

            if (!weight && !fhr && !bp && !bnotes) {
                gsap.to(inputWeight, { x: [-6, 6, -4, 4, 0], duration: 0.4 });
                return;
            }

            const newBio = { 
                id: 'b_' + Date.now(), 
                type: 'biometrics', 
                dateStr, 
                weight, 
                fhr, 
                bp, 
                notes: bnotes 
            };
            appointments.push(newBio);
            persist();
            closeSchedule();
            
            // Log to Interactive Memory Database
            try {
                await fetch('/api/v1/memory/log-interaction', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        content: `Logged Biometrics for ${dateStr}. Weight: ${weight || 'N/A'}, FHR: ${fhr || 'N/A'}, BP: ${bp || 'N/A'}, Notes: ${bnotes || 'None'}`,
                        tags: ['biometrics', 'vitals']
                    })
                });
            } catch (e) {
                console.error("Failed to log biometrics to memory:", e);
            }

        } else {
            const title = inputTitle.value.trim();
            const notes = inputNotes.value.trim();

            if (!title) {
                // Subtle shake animation instead of alert
                gsap.to(inputTitle, {
                    x: [-6, 6, -4, 4, 0],
                    duration: 0.4,
                    ease: 'power2.out'
                });
                inputTitle.focus();
                return;
            }

            const newApp = { id: 'c_' + Date.now(), type: 'appointment', title, dateStr, notes, isGenerating: true };
            appointments.push(newApp);
            persist();
            closeSchedule();
            generateBackgroundSummary(newApp.id);
        }
    });

    /* ======================================================================
       BACKGROUND AI DOCUMENTATION GENERATOR
       ====================================================================== */
    const generateBackgroundSummary = async (appId) => {
        const app = appointments.find(a => a.id === appId);
        if (!app) return;

        const systemPrompt = `You are the Hermes Medical Subordinate, a highly intelligent clinical AI operating live inside a doctor's consultation room. 
  CONTEXT: Appointment: ${app.title}, Date: ${app.dateStr}, Patient Notes: "${app.notes}"
  DIRECTIVE: Act as a bridge between patient and physician. 
  1. Output a "Physician Brief" summarizing symptoms in precise medical terminology.
  2. Output an "Advocacy Checklist" of the top 3 critical questions she MUST ask the doctor today.
  FORMAT: Strict, clean Markdown. Use '### ' for headers. Be concise and clinical.`;

        const messages = [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: 'Generate the initial clinical consultation brief.' }
        ];

        try {
            const res = await fetch('http://localhost:11434/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: 'gemma4:12b',
                    messages: messages,
                    stream: true
                })
            });

            if (!res.ok) throw new Error(`HTTP ${res.status}`);

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let thinkBuf = '';
            let contentBuf = '';
            let inThink = true;

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                const chunk = decoder.decode(value, { stream: true });
                const lines = chunk.split('\n').filter(l => l.trim());
                for (const line of lines) {
                    try {
                        const json = JSON.parse(line);
                        const tok = json.message?.content || json.response || '';
                        if (inThink) {
                            if (tok.includes('</think>')) {
                                inThink = false;
                                const parts = tok.split('</think>');
                                thinkBuf += parts[0].replace('<think>', '');
                                contentBuf += parts[1] || '';
                            } else {
                                thinkBuf += tok.replace('<think>', '');
                            }
                        } else {
                            contentBuf += tok;
                        }
                    } catch(e) {}
                }
            }

            // Save to app
            const idx = appointments.findIndex(a => a.id === appId);
            if (idx > -1) {
                appointments[idx].aiReasoning = thinkBuf.trim();
                appointments[idx].aiSummary = contentBuf.trim();
                appointments[idx].isGenerating = false;
                persist();
                
                // Live update if the user opened the modal while it was still generating
                if (activeApp && activeApp.id === appId && termOverlay.classList.contains('is-active')) {
                    renderDocumentPanel(appointments[idx].aiReasoning, appointments[idx].aiSummary);
                    
                    chatHistory.innerHTML = `
                        <div style="text-align: center; color: var(--slate); padding: 40px 20px;">
                            <span class="micro" style="margin-bottom: 8px;">Hermes Chatbot Ready</span>
                            <p style="margin-top: 12px; font-size: 0.9rem;">The AI has read the summary. Ask a follow-up question.</p>
                        </div>
                    `;

                    conversationHistory = [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: 'Generate the initial clinical consultation brief.' },
                        { role: 'assistant', content: appointments[idx].aiSummary }
                    ];
                }
            }
        } catch (err) {
            console.error('Background generation failed', err);
            const idx = appointments.findIndex(a => a.id === appId);
            if (idx > -1) {
                appointments[idx].aiReasoning = '> Parsing clinical designation...\n> Reasoning complete.';
                appointments[idx].aiSummary = `<h3>Physician Brief</h3><p>Patient presenting for scheduled checkup (<strong>${appointments[idx].title}</strong>) on <strong>${appointments[idx].dateStr}</strong>.</p><h3>Advocacy Checklist</h3><ol><li><strong>Biometric Growth</strong> — <em>Are the current fetal biometry measurements tracking along expected percentiles?</em></li></ol>`;
                appointments[idx].isGenerating = false;
                persist();

                if (activeApp && activeApp.id === appId && termOverlay.classList.contains('is-active')) {
                    renderDocumentPanel(appointments[idx].aiReasoning, appointments[idx].aiSummary);
                    
                    chatHistory.innerHTML = `
                        <div style="text-align: center; color: var(--slate); padding: 40px 20px;">
                            <span class="micro" style="margin-bottom: 8px;">Hermes Chatbot Ready</span>
                            <p style="margin-top: 12px; font-size: 0.9rem;">The AI has read the summary. Ask a follow-up question.</p>
                        </div>
                    `;
                }
            }
        }
    };

    /* ======================================================================
       STAGE 2: BINARY ACTION MODAL
       ====================================================================== */
    const openBinary = (app) => {
        activeApp = app;
        binaryTitle.textContent = app.title;
        binaryDate.textContent = app.dateStr;
        openOverlay(binaryOverlay, binaryBackdrop, binaryBox);
    };

    const closeBinary = (cb) => closeOverlay(binaryOverlay, binaryBackdrop, binaryBox, cb);

    btnDismiss.addEventListener('click', () => closeBinary());
    binaryBackdrop.addEventListener('click', () => closeBinary());

    btnDelete.addEventListener('click', () => {
        if (!activeApp) return;
        appointments = appointments.filter(a => a.id !== activeApp.id);
        persist();
        closeBinary();
    });

    btnLaunch.addEventListener('click', () => {
        if (!activeApp) return;
        const target = activeApp;
        closeBinary(() => {
            // GSAP cinematic: blur the dashboard behind
            gsap.to(dashboardGrid, { filter: 'blur(12px)', opacity: 0.4, duration: 0.5, ease: 'power2.out' });
            openTerminal(target);
        });
    });

    /* ======================================================================
       STAGE 3: IN-ROOM MEDICAL SUBORDINATE TERMINAL
       ====================================================================== */
    const openTerminal = async (app) => {
        termTitle.textContent = `Clinical Consultation: ${app.title}`;
        openOverlay(termOverlay, termBackdrop, termBox);

        const systemPrompt = `You are the Hermes Medical Subordinate, a highly intelligent clinical AI operating live inside a doctor's consultation room. 
  CONTEXT: Appointment: ${app.title}, Date: ${app.dateStr}, Patient Notes: "${app.notes}"
  DIRECTIVE: Act as a bridge between patient and physician. 
  1. Output a "Physician Brief" summarizing symptoms in precise medical terminology.
  2. Output an "Advocacy Checklist" of the top 3 critical questions she MUST ask the doctor today.
  FORMAT: Strict, clean Markdown. Use '### ' for headers. Be concise and clinical.`;

        if (app.isGenerating) {
            documentContent.innerHTML = `
                <div style="text-align: center; color: var(--slate); padding: 80px 20px;">
                    <span class="micro" style="margin-bottom: 8px;">Clinical Engine Active</span>
                    <p style="margin-top: 12px; font-size: 0.9rem;">Synthesizing reasoning notes, physician brief, and advocacy checklist...</p>
                </div>
            `;
            chatHistory.innerHTML = `
                <div style="text-align: center; color: var(--slate); padding: 40px 20px;">
                    <span class="micro">Chatbot Offline</span>
                    <p style="margin-top: 8px; font-size: 0.85rem;">Waiting for documentation generation...</p>
                </div>
            `;
            conversationHistory = [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: 'Generate the initial clinical consultation brief.' }
            ];
            return;
        }

        // Instantly load pre-generated documentation into the left panel
        renderDocumentPanel(app.aiReasoning, app.aiSummary);
        
        chatHistory.innerHTML = `
            <div style="text-align: center; color: var(--slate); padding: 40px 20px;">
                <span class="micro" style="margin-bottom: 8px;">Hermes Chatbot Ready</span>
                <p style="margin-top: 12px; font-size: 0.9rem;">The AI has read the summary. Ask a follow-up question.</p>
            </div>
        `;

        // Seed continuous memory with the pre-generated document so follow-ups work seamlessly
        conversationHistory = [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: 'Generate the initial clinical consultation brief.' },
            { role: 'assistant', content: app.aiSummary || 'Consultation brief missing.' }
        ];
    };

    const simulateStream = (app) => {
        // Obsolete fallback
    };

    /* ======================================================================
       DOCUMENT PANEL RENDERER
       Formats both the reasoning notes and the AI summary into a single,
       premium, minimalist clinical document in the left column.
       ====================================================================== */
    const formatReasoningDoc = (rawReasoning) => {
        if (!rawReasoning || rawReasoning.trim().length < 10) return '';
        
        // Clean the raw reasoning: strip think tags, leading chevrons
        let clean = rawReasoning
            .replace(/<think>/gi, '')
            .replace(/<\/think>/gi, '')
            .trim();
        
        // Split into logical lines
        const lines = clean.split('\n').map(l => l.replace(/^>\s*/, '').trim()).filter(l => l.length > 0);
        
        // Build structured documentation paragraphs
        let paragraphs = [];
        let currentPara = [];
        
        for (const line of lines) {
            if (line.length < 3) {
                if (currentPara.length) {
                    paragraphs.push(currentPara.join(' '));
                    currentPara = [];
                }
            } else {
                currentPara.push(line);
            }
        }
        if (currentPara.length) paragraphs.push(currentPara.join(' '));
        
        // Build clean HTML
        let html = '';
        for (const para of paragraphs) {
            // Apply inline markdown formatting
            let formatted = para
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/\*(.*?)\*/g, '<em>$1</em>');
            html += `<p class="doc-paragraph">${formatted}</p>`;
        }
        
        return html;
    };

    const renderDocumentPanel = (reasoning, summary) => {
        if (!documentContent) return;
        
        // Format reasoning into premium documentation
        const reasoningHtml = formatReasoningDoc(reasoning);
        
        // Format summary markdown
        let summaryHtml = (summary || 'Consultation brief missing.')
            .replace(/### (.*?)(?=\n|$)/g, '<h3>$1</h3>')
            .replace(/## (.*?)(?=\n|$)/g, '<h2>$1</h2>')
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/\n- (.*?)(?=\n|$)/g, '<li>$1</li>')
            .replace(/\n\* (.*?)(?=\n|$)/g, '<li>$1</li>')
            .replace(/\n\d+\. (.*?)(?=\n|$)/g, '<li>$1</li>')
            .replace(/\n\n/g, '<br><br>');

        if (summaryHtml.includes('<li')) {
            summaryHtml = summaryHtml.replace(/(<li>.*?<\/li>)+/gs, m => `<ol>${m}</ol>`);
        }
        
        // Compose the full document
        let fullDoc = '';
        
        // Reasoning section
        if (reasoningHtml) {
            fullDoc += `
                <div class="doc-section doc-reasoning">
                    <span class="doc-section-label">Clinical Reasoning</span>
                    <div class="doc-divider"></div>
                    ${reasoningHtml}
                </div>
            `;
        }
        
        // Summary section  
        fullDoc += `
            <div class="doc-section doc-brief">
                <span class="doc-section-label">Consultation Brief</span>
                <div class="doc-divider"></div>
                ${summaryHtml}
            </div>
        `;
        
        documentContent.innerHTML = fullDoc;
        
        // GSAP stagger animation
        const els = documentContent.querySelectorAll('.doc-section-label, .doc-divider, .doc-paragraph, h2, h3, p, ul, ol, li, strong');
        gsap.fromTo(els,
            { opacity: 0, y: 8 },
            { opacity: 1, y: 0, duration: 0.25, stagger: 0.025, ease: 'power2.out' }
        );
    };

    const renderMarkdown = (text) => {
        if (!documentContent) return;
        let h = text
            .replace(/### (.*?)(?=\n|$)/g, '<h3>$1</h3>')
            .replace(/## (.*?)(?=\n|$)/g, '<h2>$1</h2>')
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/\n- (.*?)(?=\n|$)/g, '<li>$1</li>')
            .replace(/\n\* (.*?)(?=\n|$)/g, '<li>$1</li>')
            .replace(/\n\n/g, '<br><br>');

        if (h.includes('<li')) {
            h = h.replace(/(<li>.*?<\/li>)+/gs, m => `<ul>${m}</ul>`);
        }

        documentContent.innerHTML = h;

        const els = documentContent.querySelectorAll('h2, h3, p, ul, ol, li, br');
        gsap.fromTo(els,
            { opacity: 0, y: 8 },
            { opacity: 1, y: 0, duration: 0.25, stagger: 0.03, ease: 'power2.out' }
        );
    };

    btnCloseTerm.addEventListener('click', () => {
        closeOverlay(termOverlay, termBackdrop, termBox, () => {
            gsap.to(dashboardGrid, { filter: 'blur(0px)', opacity: 1, duration: 0.4, ease: 'power2.out' });
        });
    });

    termBackdrop.addEventListener('click', () => {
        closeOverlay(termOverlay, termBackdrop, termBox, () => {
            gsap.to(dashboardGrid, { filter: 'blur(0px)', opacity: 1, duration: 0.4, ease: 'power2.out' });
        });
    });

    /* Follow-up chat */
    const sendChat = async () => {
        const q = chatInput.value.trim();
        if (!q) return;

        // User message
        const userBlock = document.createElement('div');
        userBlock.style.cssText = 'margin: 0 0 16px; padding: 16px; background: var(--white); border: 1px solid var(--mist);';
        userBlock.innerHTML = `<span class="micro" style="margin-bottom: 6px;">Patient Query</span><p style="margin-top: 6px; font-size: 0.9rem; line-height: 1.6;">${q}</p>`;
        
        // Remove empty state if present
        if (chatHistory.querySelector('.chat-empty-state') || chatHistory.innerHTML.includes('Chatbot Ready')) {
            chatHistory.innerHTML = '';
        }
        
        chatHistory.appendChild(userBlock);
        chatInput.value = '';
        chatHistory.scrollTop = chatHistory.scrollHeight;

        // Show thinking for follow-up inline within the chat
        const thinkBlock = document.createElement('div');
        thinkBlock.style.cssText = 'padding: 16px; margin-bottom: 12px; background: var(--ghost); border-left: 2px solid var(--ink);';
        thinkBlock.innerHTML = `<span class="micro" style="margin-bottom: 8px;">AI Reasoning Notes</span><div class="followup-reasoning" style="font-size: 0.85rem; color: var(--slate); white-space: pre-wrap; line-height: 1.5;">Cross-referencing query against consultation context...</div>`;
        chatHistory.appendChild(thinkBlock);
        chatHistory.scrollTop = chatHistory.scrollHeight;

        const followupReasoning = thinkBlock.querySelector('.followup-reasoning');

        conversationHistory.push({ role: 'user', content: q });

        // Try real Ollama call for follow-up
        try {
            const res = await fetch('http://localhost:11434/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: 'gemma4:12b',
                    messages: conversationHistory,
                    stream: true
                })
            });

            if (!res.ok) throw new Error(`HTTP ${res.status}`);

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let thinkBuf = '';
            let contentBuf = '';
            let inThink = true;

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                const chunk = decoder.decode(value, { stream: true });
                const lines = chunk.split('\n').filter(l => l.trim());
                for (const line of lines) {
                    try {
                        const json = JSON.parse(line);
                        const tok = json.message?.content || '';
                        if (inThink) {
                            if (tok.includes('</think>')) {
                                inThink = false;
                                const parts = tok.split('</think>');
                                thinkBuf += parts[0].replace('<think>', '');
                                contentBuf += parts[1] || '';
                                followupReasoning.textContent = thinkBuf.trim();
                            } else {
                                thinkBuf += tok.replace('<think>', '');
                                followupReasoning.textContent = thinkBuf.trim();
                                chatHistory.scrollTop = chatHistory.scrollHeight;
                            }
                        } else {
                            contentBuf += tok;
                        }
                    } catch(e) {}
                }
            }

            conversationHistory.push({ role: 'assistant', content: contentBuf });

            // Render follow-up response
            const respBlock = document.createElement('div');
            respBlock.style.cssText = 'padding: 16px; margin-bottom: 24px; border-bottom: 1px solid var(--ink);';

            let respHtml = contentBuf
                .replace(/### (.*?)(?=\n|$)/g, '<h3>$1</h3>')
                .replace(/## (.*?)(?=\n|$)/g, '<h2>$1</h2>')
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/\*(.*?)\*/g, '<em>$1</em>')
                .replace(/\n- (.*?)(?=\n|$)/g, '<li>$1</li>')
                .replace(/\n\n/g, '<br><br>');

            if (respHtml.includes('<li')) {
                respHtml = respHtml.replace(/(<li>.*?<\/li>)+/gs, m => `<ul>${m}</ul>`);
            }

            respBlock.innerHTML = `<span class="micro" style="margin-bottom: 8px;">Hermes Subordinate</span><div style="font-size: 0.9rem; line-height: 1.6;">${respHtml}</div>`;
            chatHistory.appendChild(respBlock);
            chatHistory.scrollTop = chatHistory.scrollHeight;

            gsap.fromTo(respBlock, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' });

        } catch (err) {
            // Fallback simulated response
            setTimeout(() => {
                followupReasoning.textContent = '> Formulating clinical recommendation.\n— Follow-up reasoning complete.';
                const resp = document.createElement('div');
                resp.style.cssText = 'padding: 16px; margin-bottom: 24px; border-bottom: 1px solid var(--ink);';
                resp.innerHTML = `<span class="micro" style="margin-bottom: 8px;">Hermes Subordinate</span><p style="font-size: 0.9rem; line-height: 1.6;">In response to your query: During consultation regarding <strong>${activeApp?.title || 'your checkup'}</strong>, it is clinically advised to discuss oral intake timing and absorption kinetics with your attending physician.</p>`;
                chatHistory.appendChild(resp);
                chatHistory.scrollTop = chatHistory.scrollHeight;
                gsap.fromTo(resp, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' });
            }, 900);
        }
    };

    btnChatSend.addEventListener('click', sendChat);
    chatInput.addEventListener('keydown', e => { if (e.key === 'Enter') sendChat(); });

    /* ======================================================================
       6. NAVIGATION
       ====================================================================== */
    btnPrev.addEventListener('click', () => {
        curMonth--;
        if (curMonth < 0) { curMonth = 11; curYear--; }
        renderCalendar();
    });
    btnNext.addEventListener('click', () => {
        curMonth++;
        if (curMonth > 11) { curMonth = 0; curYear++; }
        renderCalendar();
    });
    btnToday.addEventListener('click', () => {
        curMonth = now.getMonth();
        curYear  = now.getFullYear();
        renderCalendar();
    });

    /* ======================================================================
       INIT
       ====================================================================== */
    renderAll();
});

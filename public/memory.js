const API_URL = 'http://127.0.0.1:8002/api/v1';
let allMemories = [];

document.addEventListener('DOMContentLoaded', () => {
    fetchMemories();
    setupFilters();
});

async function fetchMemories() {
    try {
        const response = await fetch(`${API_URL}/memory`);
        if (!response.ok) throw new Error("Failed to fetch memories");
        
        const data = await response.json();
        allMemories = data.timeline;
        renderTimeline('all');
    } catch (e) {
        console.error(e);
        document.getElementById('timeline-container').innerHTML = `<div class="empty-state">Error loading memories.</div>`;
    }
}

function setupFilters() {
    const btns = document.querySelectorAll('.filter-btn');
    btns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            btns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            renderTimeline(e.target.dataset.filter);
        });
    });
}

function renderTimeline(filterType) {
    const container = document.getElementById('timeline-container');
    container.innerHTML = '';
    
    let filtered = allMemories;
    if (filterType !== 'all') {
        filtered = allMemories.filter(m => m.subtype === filterType || m.type === filterType);
    }
    
    if (filtered.length === 0) {
        container.innerHTML = `<div class="empty-state">No memories found for this category yet.</div>`;
        return;
    }
    
    filtered.forEach(memory => {
        const dateStr = new Date(memory.created_at).toLocaleString(undefined, {
            year: 'numeric', month: 'short', day: 'numeric', 
            hour: '2-digit', minute: '2-digit'
        });
        
        const card = document.createElement('div');
        card.className = 'timeline-card';
        
        let typeLabel = memory.type.toUpperCase();
        if (memory.subtype) typeLabel = memory.subtype.replace('_', ' ').toUpperCase();
        
        let contentHtml = '';
        
        if (memory.type === 'chat') {
            const sender = memory.subtype === 'user' ? 'YOU' : 'HERMES (AI)';
            const borderStyle = memory.subtype === 'user' ? 'border-left: 3px solid var(--ink);' : 'border-left: 3px solid #00CC66;';
            contentHtml = `
                <div class="timeline-content-wrapper" style="${borderStyle}">
                    <div style="font-size: 0.65rem; font-weight: 700; letter-spacing: 0.1em; color: var(--slate); margin-bottom: 8px;">AUTHOR: ${sender}</div>
                    <div style="font-size: 0.95rem; line-height: 1.5; color: var(--ink);">
                        ${memory.content.message.replace(/\\n/g, '<br>')}
                    </div>
                </div>
            `;
        } 
        else if (memory.type === 'summary') {
            contentHtml = `
                <div class="timeline-content-wrapper" style="border-left: 3px solid var(--ink);">
                    <h3>SYNTHESIZED KNOWLEDGE</h3>
                    <div style="font-size: 0.95rem; line-height: 1.6; color: var(--ink);">
                        ${memory.content.summary.replace(/\\n/g, '<br>')}
                    </div>
                </div>
            `;
        }
        else if (memory.subtype === 'ultrasound_analysis') {
            contentHtml = `
                <div class="timeline-content-wrapper" style="border-left: 3px solid var(--ink);">
                    <h3>WEEK ${memory.content.week} SCAN</h3>
                    <p><em>Remarks: ${memory.content.remarks}</em></p>
                    <div style="margin-top: 16px;">
                        ${memory.content.analysis_html}
                    </div>
                </div>
            `;
        }
        else if (memory.subtype === 'add_appointment') {
            contentHtml = `
                <div class="timeline-content-wrapper" style="border-left: 3px solid var(--ink);">
                    <h3>APPOINTMENT SCHEDULED</h3>
                    <div style="display: grid; grid-template-columns: 100px 1fr; gap: 8px; margin-bottom: 12px;">
                        <span style="font-weight: 600; font-size: 0.8rem; letter-spacing: 0.05em; color: var(--slate);">TITLE</span>
                        <span>${memory.content.title || 'N/A'}</span>
                        
                        <span style="font-weight: 600; font-size: 0.8rem; letter-spacing: 0.05em; color: var(--slate);">DATE</span>
                        <span>${memory.content.weekStr || 'TBD'}</span>
                        
                        <span style="font-weight: 600; font-size: 0.8rem; letter-spacing: 0.05em; color: var(--slate);">STAGE</span>
                        <span>${(memory.content.trimester || '').toUpperCase()}</span>
                    </div>
                    <p style="border-top: 1px solid var(--mist); padding-top: 12px; font-size: 0.9rem;">
                        <strong>NOTES:</strong> ${memory.content.notes || 'None'}
                    </p>
                </div>
            `;
        }
        else {
            contentHtml = `<pre style="white-space: pre-wrap; font-size: 12px; color: var(--slate); background: var(--ghost); padding: 16px; border: 1px solid var(--mist);">${JSON.stringify(memory.content, null, 2)}</pre>`;
        }
        
        card.innerHTML = `
            <div class="timeline-meta">
                <span class="timeline-type">${typeLabel}</span>
                <span class="timeline-date">${dateStr}</span>
            </div>
            ${contentHtml}
        `;
        
        container.appendChild(card);
    });
}

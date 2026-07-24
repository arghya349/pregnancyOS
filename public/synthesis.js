document.addEventListener("DOMContentLoaded", () => {
    // ─── DOM refs ───
    const inpName      = document.getElementById("inp-name");
    const btnCreate    = document.getElementById("btn-create");
    const nbList       = document.getElementById("nb-list");

    const rightTitle   = document.getElementById("right-title");
    const rightStatus  = document.getElementById("right-status");

    const viewEmpty    = document.getElementById("view-empty");
    const viewSetup    = document.getElementById("view-setup");
    const viewChat     = document.getElementById("view-chat");
    const urlGrid      = document.getElementById("url-grid");
    const btnSynthesize = document.getElementById("btn-synthesize");

    const chatMessages = document.getElementById("chat-messages");
    const chatInput    = document.getElementById("chat-input");
    const btnSend      = document.getElementById("btn-send");

    const overlay      = document.getElementById("overlay");
    const overlayLabel = document.getElementById("overlay-label");
    const agentLog     = document.getElementById("agent-log");

    const API = "http://127.0.0.1:8002";

    let notebooks = [];
    let activeNb  = null;  // the currently selected notebook object

    // ─── Build the 20 URL input rows ───
    for (let i = 1; i <= 20; i++) {
        const row = document.createElement("div");
        row.className = "url-row";
        row.innerHTML = `
            <span class="num">${String(i).padStart(2, "0")}</span>
            <input type="text" class="url-input" placeholder="https://www.youtube.com/watch?v=..." data-idx="${i}">
        `;
        urlGrid.appendChild(row);
    }

    // highlight filled inputs
    urlGrid.addEventListener("input", (e) => {
        if (e.target.classList.contains("url-input")) {
            e.target.classList.toggle("filled", e.target.value.trim() !== "");
        }
    });

    // ─── GSAP entrance ───
    gsap.from(".panel-left", { x: -40, opacity: 0, duration: 0.5, ease: "power3.out" });
    gsap.from(".panel-right", { x: 40, opacity: 0, duration: 0.5, ease: "power3.out", delay: 0.15 });

    // ─── Data helpers ───
    async function loadNotebooks() {
        try {
            const res = await fetch(`${API}/api/v1/synthesis/notebooks`);
            if (res.ok) {
                const data = await res.json();
                notebooks = data.notebooks || [];
            }
        } catch (e) {
            console.error("Load notebooks failed:", e);
            alert("Could not connect to the backend API (Port 8002). Please ensure FastAPI is running.");
        }
        renderList();
    }

    function renderList() {
        nbList.innerHTML = "";
        notebooks.forEach(nb => {
            const card = document.createElement("div");
            card.className = "nb-card" + (activeNb && activeNb.id === nb.id ? " active" : "");

            const pillClass = nb.synthesized ? "pill-ready" : "pill-empty";
            const pillText  = nb.synthesized ? "Ready" : `${nb.videos.length} URLs`;

            card.innerHTML = `
                <div class="nb-card-top">
                    <h3>${nb.name}</h3>
                    <span class="pill ${pillClass}">${pillText}</span>
                </div>
                <div class="nb-card-meta">${nb.videos.length} video${nb.videos.length !== 1 ? "s" : ""} · ${nb.synthesized ? "Synthesized" : "Not synthesized"}</div>
                <button class="btn btn-danger nb-delete" style="margin-top:8px;">Delete</button>
            `;

            card.addEventListener("click", (e) => {
                if (e.target.classList.contains("nb-delete")) return;
                selectNotebook(nb);
            });

            card.querySelector(".nb-delete").addEventListener("click", async (e) => {
                e.stopPropagation();
                if (!confirm(`Delete "${nb.name}"?`)) return;
                try {
                    await fetch(`${API}/api/v1/synthesis/notebooks/${nb.id}`, { method: "DELETE" });
                    if (activeNb && activeNb.id === nb.id) {
                        activeNb = null;
                        showView("empty");
                        rightTitle.textContent = "Select or Create a Notebook";
                        rightStatus.textContent = "No notebook selected";
                        rightStatus.style.color = "#8A8480";
                    }
                    await loadNotebooks();
                } catch (err) { console.error(err); }
            });

            nbList.appendChild(card);
        });
    }

    // ─── View switching ───
    function showView(name) {
        viewEmpty.style.display  = name === "empty"  ? "flex" : "none";
        viewSetup.classList.toggle("visible", name === "setup");
        viewChat.classList.toggle("visible",  name === "chat");
    }

    function selectNotebook(nb) {
        activeNb = nb;
        renderList();

        rightTitle.textContent = nb.name;

        if (nb.synthesized) {
            rightStatus.textContent = "Knowledge loaded · Agent 8 active";
            rightStatus.style.color = "#065F46";
            showView("chat");
            chatMessages.innerHTML = `<div class="msg bot">Hello. I have absorbed the master memory for <strong>${nb.name}</strong>. Ask me anything about these videos.</div>`;
        } else {
            rightStatus.textContent = "Paste URLs below and synthesize";
            rightStatus.style.color = "#92400E";
            showView("setup");
            // populate existing URLs into the inputs
            const inputs = urlGrid.querySelectorAll(".url-input");
            inputs.forEach((inp, i) => {
                inp.value = nb.videos[i] || "";
                inp.classList.toggle("filled", inp.value !== "");
            });
        }
    }

    // ─── Create notebook → immediately open the 20-URL setup ───
    btnCreate.addEventListener("click", async () => {
        const name = inpName.value.trim();
        if (!name) return;
        try {
            const res = await fetch(`${API}/api/v1/synthesis/notebooks`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name })
            });
            if (res.ok) {
                const newNb = await res.json();
                inpName.value = "";
                await loadNotebooks();
                // auto-select the new notebook so setup view opens
                selectNotebook(notebooks.find(n => n.id === newNb.id));
            }
        } catch (e) { 
            console.error(e);
            alert("Error creating notebook. Is the backend running?");
        }
    });

    // ─── Synthesize ───
    btnSynthesize.addEventListener("click", async () => {
        if (!activeNb) return;

        const inputs = urlGrid.querySelectorAll(".url-input");
        const urls = Array.from(inputs).map(i => i.value.trim()).filter(v => v !== "");

        if (urls.length === 0) {
            alert("Paste at least one YouTube URL.");
            return;
        }

        // show overlay
        overlay.classList.add("visible");
        agentLog.textContent = "";
        function log(msg) {
            agentLog.textContent += msg + "\n";
            agentLog.scrollTop = agentLog.scrollHeight;
        }

        try {
            // 1. Save URLs to notebook
            log("[System] Saving URLs to notebook...");
            overlayLabel.textContent = "Saving video URLs...";
            for (const url of urls) {
                if (!activeNb.videos.includes(url)) {
                    await fetch(`${API}/api/v1/synthesis/notebooks/${activeNb.id}/videos`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ url })
                    });
                }
            }
            log(`[System] ${urls.length} URL(s) saved.`);

            // 2. Trigger multi-agent synthesis
            log("[Agent 1] Fetching transcripts & splitting into chunks...");
            overlayLabel.textContent = "Agents reading transcripts...";

            const res = await fetch(`${API}/api/v1/synthesis/notebooks/${activeNb.id}/synthesize`, {
                method: "POST"
            });

            if (res.ok) {
                log("[Agents 2-6] Parallel summarization complete.");
                log("[Agent 7] Master memory aggregated and saved.");
                log("[Agent 8] Chatbot ready.");
                await loadNotebooks();
                selectNotebook(notebooks.find(n => n.id === activeNb.id));
            } else {
                const err = await res.json();
                log("[ERROR] " + (err.detail || "Synthesis failed."));
                alert("Synthesis failed: " + (err.detail || "Unknown error"));
            }
        } catch (e) {
            console.error(e);
            log("[ERROR] " + e.message);
            alert("Connection error during synthesis.");
        } finally {
            overlay.classList.remove("visible");
        }
    });

    // ─── Chat (Agent 8) ───
    async function sendChat() {
        const text = chatInput.value.trim();
        if (!text || !activeNb || !activeNb.synthesized) return;

        // user message
        const userDiv = document.createElement("div");
        userDiv.className = "msg user";
        userDiv.textContent = text;
        chatMessages.appendChild(userDiv);
        chatInput.value = "";
        chatMessages.scrollTop = chatMessages.scrollHeight;

        // thinking indicator
        const botDiv = document.createElement("div");
        botDiv.className = "msg bot";
        botDiv.innerHTML = '<em style="color:#8A8480;">Agent 8 is thinking...</em>';
        chatMessages.appendChild(botDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;

        chatInput.disabled = true;
        btnSend.disabled = true;

        try {
            const res = await fetch(`${API}/api/v1/synthesis/notebooks/${activeNb.id}/chat`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ question: text })
            });
            if (res.ok) {
                const data = await res.json();
                botDiv.textContent = data.answer;
            } else {
                botDiv.textContent = "[Agent Error: Could not generate response]";
            }
        } catch (e) {
            botDiv.textContent = "[Connection Error]";
        }

        chatInput.disabled = false;
        btnSend.disabled = false;
        chatMessages.scrollTop = chatMessages.scrollHeight;
        chatInput.focus();
    }

    btnSend.addEventListener("click", sendChat);
    chatInput.addEventListener("keypress", (e) => { if (e.key === "Enter") sendChat(); });

    // ─── Initial load ───
    loadNotebooks();
});

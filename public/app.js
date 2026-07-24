document.addEventListener('DOMContentLoaded', () => {
    const nodes = document.querySelectorAll('.intent-node');
    const backBtn = document.getElementById('back-btn');
    const container = document.querySelector('.nodes-container');
    const viewport = document.getElementById('app-viewport');
    let activeNode = null;
    let nodeOriginalStyles = new Map();

    // 1. Initial Staggered Reveal Animation
    gsap.to('.node-header', {
        opacity: 1,
        y: 0,
        stagger: 0.1,
        duration: 0.8,
        ease: "power3.out",
        delay: 0.2
    });

    // 2. Hover Interactions
    nodes.forEach(node => {
        node.addEventListener('mouseenter', () => {
            if (!activeNode) gsap.to(node, { y: -2, duration: 0.3, ease: 'power2.out' });
        });
        node.addEventListener('mouseleave', () => {
            if (!activeNode) gsap.to(node, { y: 0, duration: 0.3, ease: 'power2.out' });
        });

        // 3. Click State (The Morph)
        node.addEventListener('click', () => {
            if (activeNode) return; // Ignore clicks if something is already expanded
            if (node.id === 'node-calendar') {
                window.location.href = 'journey.html';
                return;
            }
            if (node.id === 'node-synthesis') {
                window.location.href = 'synthesis.html';
                return;
            }
            activeNode = node;

            // Get viewport coordinates for absolute positioning
            const viewportRect = viewport.getBoundingClientRect();
            const rect = node.getBoundingClientRect();

            // Save original styles to restore later
            nodeOriginalStyles.set(node, {
                gridColumn: getComputedStyle(node).gridColumn,
                gridRow: getComputedStyle(node).gridRow
            });

            const isWhisper = node.classList.contains('whisper-mode');

            // Prepare node for absolute morphing (or fixed for full screen)
            gsap.set(node, {
                position: 'fixed',
                top: rect.top,
                left: rect.left,
                width: rect.width,
                height: rect.height,
                margin: 0,
                zIndex: 100
            });

            // Whisper Mode trigger
            if (isWhisper) {
                document.body.classList.add('dark-mode');
            }
            // Always hide header when expanded to feel like a true full-screen app
            gsap.to(node.querySelector('.node-header'), { opacity: 0, duration: 0.3 });

            const tl = gsap.timeline();

            // Fade out other nodes
            nodes.forEach(otherNode => {
                if (otherNode !== node) {
                    tl.to(otherNode, { opacity: 0, scale: 0.95, duration: 0.3, ease: 'power2.inOut' }, 0);
                }
            });

            // Expand clicked node
            tl.to(node, {
                top: 0,
                left: 0,
                width: '100vw',
                height: '100vh',
                padding: isWhisper ? 0 : 40,
                borderRadius: 0,
                border: 'none',
                duration: 0.6,
                ease: 'power3.inOut',
                onComplete: () => {
                    node.querySelector('.node-header').style.display = 'none';
                    const content = node.querySelector('.node-content');
                    content.classList.remove('hidden');
                    gsap.to(content, { opacity: 1, duration: 0.4, ease: 'power2.out' });
                    
                    // Show back button
                    gsap.to(backBtn, { opacity: 1, pointerEvents: 'auto', duration: 0.3 });
                }
            }, 0);
        });
    });

    // 4. Back to Center
    backBtn.addEventListener('click', () => {
        if (!activeNode) return;

        const content = activeNode.querySelector('.node-content');
        const isWhisper = activeNode.classList.contains('whisper-mode');
        
        // Hide back button and Whisper Mode
        gsap.to(backBtn, { opacity: 0, pointerEvents: 'none', duration: 0.2 });
        document.body.classList.remove('dark-mode');

        activeNode.querySelector('.node-header').style.display = 'block';
        gsap.to(activeNode.querySelector('.node-header'), { opacity: 1, duration: 0.3, delay: 0.3 });

        const tl = gsap.timeline();

        // Fade out expanded content
        tl.to(content, { 
            opacity: 0, 
            duration: 0.2,
            onComplete: () => content.classList.add('hidden')
        }, 0);

        // Contract the node back to its grid spot
        const original = nodeOriginalStyles.get(activeNode);
        
        tl.to(activeNode, {
            top: 'auto',
            left: 'auto',
            width: 'auto',
            height: 'auto',
            position: 'relative',
            padding: 32,
            borderRadius: 12,
            border: '1px solid var(--border-subtle)',
            gridColumn: original.gridColumn,
            gridRow: original.gridRow,
            duration: 0.6,
            ease: 'power3.inOut',
            onComplete: () => {
                activeNode = null;
            }
        });

        // Fade in other nodes
        nodes.forEach(otherNode => {
            if (otherNode !== activeNode) {
                tl.to(otherNode, { opacity: 1, scale: 1, duration: 0.4, ease: 'power2.out' }, "-=0.2");
            }
        });
    });

    // 5. The Whisper Capsule Logic
    const whisperInput = document.getElementById('whisper-input');
    const whisperSendBtn = document.getElementById('whisper-send-btn');
    const whisperStream = document.getElementById('whisper-stream');
    const whisperLayout = document.querySelector('.whisper-chat-layout');

    let chatHistory = [
        { role: 'system', content: 'You are a warm, minimalist digital companion. Your tone is calm, reassuring, and completely focused on the user. Do not be overly talkative. Format your responses elegantly in simple markdown.' }
    ];

    if (whisperInput && whisperSendBtn && whisperStream) {
        
        // Auto-resize textarea
        whisperInput.addEventListener('input', function() {
            this.style.height = 'auto';
            this.style.height = (this.scrollHeight) + 'px';
        });

        const submitThought = async () => {
            const text = whisperInput.value.trim();
            if (!text) return;

            // Transition from center input to bottom sticky chat layout
            if (whisperLayout && whisperLayout.classList.contains('initial-center')) {
                whisperLayout.classList.remove('initial-center');
                whisperStream.classList.remove('hidden');
            }

            // Inject book context into system prompt if a book was uploaded
            if (window._currentBookText) {
                chatHistory[0] = { 
                    role: 'system', 
                    content: `You are a warm, minimalist digital companion and clinical book assistant. You have access to the full text of the book/document uploaded by the user ("${window._currentBookName}"):\n\n${window._currentBookText.slice(0, 16000)}\n\nWhen the user asks about the book, document, or medical advice, answer accurately and concisely based on this uploaded text. Format your responses elegantly in simple markdown.`
                };
            }

            // Add user thought to history
            chatHistory.push({ role: 'user', content: text });

            // State 2: Thinking
            whisperInput.disabled = true;
            whisperSendBtn.disabled = true;
            
            // Subtle organic pulsing animation
            const pulseAnim = gsap.to(whisperInput, {
                opacity: 0.5,
                yoyo: true,
                repeat: -1,
                duration: 0.8,
                ease: 'power1.inOut'
            });

            // Morph input to past thought
            const thoughtEl = document.createElement('div');
            thoughtEl.className = 'whisper-past-thought';
            thoughtEl.textContent = text;
            whisperStream.appendChild(thoughtEl);

            // Create container for the new response (thinking + reply)
            const responseContainer = document.createElement('div');
            responseContainer.className = 'whisper-response-container';
            
            const thinkingEl = document.createElement('div');
            thinkingEl.className = 'whisper-thinking';
            
            const replyEl = document.createElement('div');
            replyEl.className = 'whisper-reply';

            responseContainer.appendChild(thinkingEl);
            responseContainer.appendChild(replyEl);
            whisperStream.appendChild(responseContainer);

            // Reset textarea visually while waiting
            whisperInput.value = '';
            whisperInput.style.height = 'auto';
            whisperStream.scrollTop = whisperStream.scrollHeight;

            try {
                // Using standard Ollama OpenAI compatibility endpoint and streaming
                const response = await fetch('http://127.0.0.1:11434/v1/chat/completions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        model: 'gemma4:12b',
                        messages: chatHistory,
                        stream: true
                    })
                });

                pulseAnim.kill();
                gsap.set(whisperInput, { opacity: 1 });
                gsap.fromTo(responseContainer, 
                    { y: 15, opacity: 0 },
                    { y: 0, opacity: 1, duration: 0.8, ease: 'power3.out' }
                );

                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let fullContent = '';

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    
                    const chunk = decoder.decode(value, { stream: true });
                    const lines = chunk.split('\n');
                    
                    for (const line of lines) {
                        if (line.startsWith('data: ') && !line.includes('[DONE]')) {
                            try {
                                const data = JSON.parse(line.slice(6));
                                const delta = data.choices?.[0]?.delta || {};
                                const reasoningData = delta.reasoning || delta.reasoning_content || delta.thinking || data.message?.thinking || data.message?.reasoning || '';
                                
                                // Support Ollama's native reasoning if present
                                if (reasoningData) {
                                    thinkingEl.style.display = 'block';
                                    const currentThinking = thinkingEl.innerText.replace('- thinking\n', '');
                                    thinkingEl.innerText = "- thinking\n" + (currentThinking + reasoningData).trim();
                                }
                                
                                const content = delta.content || '';
                                if (content) {
                                    fullContent += content;
                                    
                                    // Fallback for models that output <think> inside content
                                    const afterThinkParts = fullContent.split('</think>');
                                    if (afterThinkParts.length > 1) {
                                        // Finished thinking
                                        const thinkParts = afterThinkParts[0].split('<think>');
                                        const thinkingText = (thinkParts.length > 1 ? thinkParts[1] : thinkParts[0]).trim();
                                        if (thinkingText && !reasoningData) {
                                            thinkingEl.style.display = 'block';
                                            thinkingEl.innerText = "- thinking\n" + thinkingText;
                                        }
                                        replyEl.innerText = afterThinkParts.slice(1).join('</think>').replace(/^\\n+/, '');
                                    } else {
                                        const thinkParts = fullContent.split('<think>');
                                        if (thinkParts.length > 1) {
                                            // Currently inside think block
                                            if (!reasoningData) {
                                                thinkingEl.style.display = 'block';
                                                thinkingEl.innerText = "- thinking\n" + thinkParts[1].trim();
                                            }
                                        } else {
                                            // No think block
                                            if (!reasoningData && !thinkingEl.innerText) {
                                                replyEl.innerText = fullContent;
                                            } else {
                                                // If we have reasoning but no <think> in content, just append content
                                                replyEl.innerText += content;
                                            }
                                        }
                                    }
                                }
                                whisperStream.scrollTop = whisperStream.scrollHeight;
                            } catch (e) {}
                        }
                    }
                }

                // Add assistant response to history
                chatHistory.push({ role: 'assistant', content: fullContent });

                // Log chat to Interactive Memory securely via interceptor
                fetch('http://127.0.0.1:8002/api/v1/memory/log-chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ user_message: text, assistant_message: fullContent })
                }).catch(e => console.error("Memory Log Error:", e));

                // Re-enable input
                whisperInput.disabled = false;
                whisperSendBtn.disabled = false;
                setTimeout(() => whisperInput.focus(), 100);

            } catch (err) {
                console.error('Whisper API Error:', err);
                replyEl.innerText = `Error connecting to the local agent: ${err.message}. If you are opening this file directly in the browser, it might be a CORS issue. Try running a local server (e.g., python3 -m http.server) and access it via localhost.`;
                pulseAnim.kill();
                gsap.to(whisperInput, { opacity: 1 });
                whisperInput.disabled = false;
                whisperSendBtn.disabled = false;
                whisperInput.focus();
            }
        };

        whisperInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submitThought();
            }
        });

        whisperSendBtn.addEventListener('click', (e) => {
            e.preventDefault();
            submitThought();
        });
    }

    // 6. Clinical Vault Logic
    const dropZone = document.getElementById('clinical-drop-zone');
    const checklistContainer = document.getElementById('clinical-checklist-container');

    if (dropZone && checklistContainer) {
        // Prevent default drag behaviors
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            dropZone.addEventListener(eventName, preventDefaults, false);
        });

        function preventDefaults(e) {
            e.preventDefault();
            e.stopPropagation();
        }

        // Highlight drop zone
        dropZone.addEventListener('dragover', () => {
            gsap.to(dropZone, { scale: 1.02, backgroundColor: '#EAE6E1', duration: 0.2 });
            const header = dropZone.querySelector('.drop-zone-header');
            if (header) header.innerText = "Release to Parse";
        });

        dropZone.addEventListener('dragleave', () => {
            gsap.to(dropZone, { scale: 1, backgroundColor: '#F4F2F0', duration: 0.2 });
            const header = dropZone.querySelector('.drop-zone-header');
            if (header) header.innerText = "Drop Medical PDFs Here";
        });

        dropZone.addEventListener('drop', async (e) => {
            gsap.to(dropZone, { scale: 1, backgroundColor: '#F4F2F0', duration: 0.2 });
            
            const file = e.dataTransfer.files[0];
            if (!file || file.type !== 'application/pdf') {
                const header = dropZone.querySelector('.drop-zone-header');
                if (header) header.innerText = "Please drop a valid PDF file";
                setTimeout(() => {
                    if (header) header.innerText = "Drop Medical PDFs Here";
                }, 2000);
                return;
            }

            // Set up PDF.js worker
            pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';

            // Processing State
            dropZone.innerHTML = '<div class="pulsing-circle"></div><p class="drop-zone-subtext" style="margin-top:20px;">Gemma is reading your file...</p>';
            
            // Pulse animation
            const pulseDropAnim = gsap.to(dropZone.querySelector('.pulsing-circle'), {
                scale: 1.2,
                opacity: 0.5,
                yoyo: true,
                repeat: -1,
                duration: 0.8,
                ease: 'power1.inOut'
            });

            try {
                // Multi-page PDF/Book extraction
                const arrayBuffer = await file.arrayBuffer();
                const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
                let fullBookText = "";
                const maxPages = Math.min(pdf.numPages, 25);
                for (let p = 1; p <= maxPages; p++) {
                    const page = await pdf.getPage(p);
                    const textContent = await page.getTextContent();
                    fullBookText += textContent.items.map(item => item.str).join(' ') + "\n\n";
                }
                const rawText = fullBookText.trim();
                window._currentBookText = rawText;
                window._currentBookName = file.name;

                // Update Book Chat Title
                const bookTitleEl = document.getElementById('book-chat-title');
                if (bookTitleEl) {
                    bookTitleEl.textContent = `📖 Chat With Uploaded Book: ${file.name}`;
                }

                // Send to local agent for initial summary/checklist
                const response = await fetch('http://127.0.0.1:11434/v1/chat/completions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        model: 'gemma4:12b',
                        messages: [
                            { role: 'system', content: 'You are a clinical assistant. Extract only the key medical dates, required tests, dietary advice, and direct doctor advice from this book/document text. Format it as a clean, minimalist markdown checklist. Keep it brief and structured.' },
                            { role: 'user', content: rawText.slice(0, 12000) }
                        ],
                        stream: false
                    })
                });

                const data = await response.json();
                const checklist = data.choices && data.choices[0] ? data.choices[0].message.content : "No output from agent.";
                
                // Minimalist markdown formatting
                let formattedHtml = checklist
                    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                    .replace(/\n- (.*?)(?=\n|$)/g, '<li>$1</li>')
                    .replace(/\n\* (.*?)(?=\n|$)/g, '<li>$1</li>')
                    .replace(/\n\n/g, '<br><br>');
                
                if (formattedHtml.includes('<li>')) {
                    formattedHtml = '<ul>' + formattedHtml + '</ul>';
                }

                checklistContainer.innerHTML = `<h4 class="swiss-subtitle" style="margin-top: 0; color: var(--text-primary);">Document Checklist & Key Takeaways</h4>` + formattedHtml;

                // The Reveal of Both Checklist and Book Chatbot
                pulseDropAnim.kill();
                const workspace = document.getElementById('clinical-workspace');
                
                const tl = gsap.timeline();
                tl.to(dropZone, { height: 90, padding: '16px', minHeight: 0, flex: 'none', duration: 0.6, ease: 'power3.inOut' })
                  .to(dropZone.children, { opacity: 0, duration: 0.2 }, "-=0.6")
                  .add(() => {
                      dropZone.innerHTML = `<h3 class="drop-zone-header" style="font-size: 1.1rem; margin: 0;">📚 Loaded: ${file.name} (${pdf.numPages} Pages) — Drop another PDF to replace</h3>`;
                  })
                  .to(dropZone.children, { opacity: 1, duration: 0.3 })
                  .add(() => { 
                      checklistContainer.classList.remove('hidden'); 
                      if (workspace) workspace.classList.remove('hidden');
                  })
                  .fromTo(workspace || checklistContainer, { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }, "-=0.3");

            } catch (error) {
                console.error("PDF Extraction Error:", error);
                pulseDropAnim.kill();
                dropZone.innerHTML = '<h3 class="drop-zone-header">Error Parsing PDF</h3><p class="drop-zone-subtext">Could not process the file.</p>';
            }
        });

        // Book Chatbot Event Handling
        const bookSendBtn = document.getElementById('book-chat-send');
        const bookInput = document.getElementById('book-chat-input');
        const bookStream = document.getElementById('book-chat-stream');

        const handleBookChat = async () => {
            if (!bookInput || !bookStream) return;
            const query = bookInput.value.trim();
            if (!query) return;

            if (!window._currentBookText) {
                alert("Please drop/upload a PDF book first!");
                return;
            }

            // User message element
            const userEl = document.createElement('div');
            userEl.className = 'book-user-msg';
            userEl.textContent = query;
            bookStream.appendChild(userEl);

            // Response container
            const respCont = document.createElement('div');
            respCont.className = 'whisper-response-container';
            respCont.style.display = 'flex';
            respCont.style.flexDirection = 'column';
            respCont.style.gap = '8px';

            const thinkEl = document.createElement('div');
            thinkEl.className = 'book-thinking-box';
            thinkEl.style.display = 'none';

            const replyEl = document.createElement('div');
            replyEl.className = 'book-reply-box';

            respCont.appendChild(thinkEl);
            respCont.appendChild(replyEl);
            bookStream.appendChild(respCont);

            bookInput.value = '';
            bookStream.scrollTop = bookStream.scrollHeight;

            try {
                const response = await fetch('http://127.0.0.1:11434/v1/chat/completions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        model: 'gemma4:12b',
                        messages: [
                            { role: 'system', content: `You are an expert clinical and pregnancy book assistant. You are answering questions grounded in the following full text of the book/document uploaded by the user ("${window._currentBookName}"):\n\n${window._currentBookText.slice(0, 18000)}\n\nAnswer accurately and concisely based on this document.` },
                            { role: 'user', content: query }
                        ],
                        stream: true
                    })
                });

                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let fullContent = '';

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;

                    const chunk = decoder.decode(value, { stream: true });
                    const lines = chunk.split('\n');

                    for (const line of lines) {
                        if (line.startsWith('data: ') && !line.includes('[DONE]')) {
                            try {
                                const data = JSON.parse(line.slice(6));
                                const delta = data.choices?.[0]?.delta || {};
                                const reasoningData = delta.reasoning || delta.reasoning_content || delta.thinking || data.message?.thinking || data.message?.reasoning || '';

                                if (reasoningData) {
                                    thinkEl.style.display = 'block';
                                    const currentThinking = thinkEl.innerText.replace('- thinking\n', '');
                                    thinkEl.innerText = "- thinking\n" + (currentThinking + reasoningData).trim();
                                }

                                const content = delta.content || '';
                                if (content) {
                                    fullContent += content;
                                    
                                    const afterThinkParts = fullContent.split('</think>');
                                    if (afterThinkParts.length > 1) {
                                        const thinkParts = afterThinkParts[0].split('<think>');
                                        const thinkingText = (thinkParts.length > 1 ? thinkParts[1] : thinkParts[0]).trim();
                                        if (thinkingText && !reasoningData) {
                                            thinkEl.style.display = 'block';
                                            thinkEl.innerText = "- thinking\n" + thinkingText;
                                        }
                                        replyEl.innerText = afterThinkParts.slice(1).join('</think>').replace(/^\n+/, '');
                                    } else {
                                        const thinkParts = fullContent.split('<think>');
                                        if (thinkParts.length > 1) {
                                            if (!reasoningData) {
                                                thinkEl.style.display = 'block';
                                                thinkEl.innerText = "- thinking\n" + thinkParts[1].trim();
                                            }
                                        } else {
                                            if (!reasoningData && !thinkEl.innerText) {
                                                replyEl.innerText = fullContent;
                                            } else {
                                                replyEl.innerText += content;
                                            }
                                        }
                                    }
                                }
                                bookStream.scrollTop = bookStream.scrollHeight;
                            } catch (e) {}
                        }
                    }
                }

                // Log chat to Interactive Memory securely via interceptor
                fetch('http://127.0.0.1:8002/api/v1/memory/log-chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ user_message: query, assistant_message: fullContent })
                }).catch(e => console.error("Memory Log Error:", e));

            } catch (err) {
                replyEl.innerText = "Error communicating with local Gemma model: " + err.message;
            }
        };

        if (bookSendBtn && bookInput) {
            bookSendBtn.addEventListener('click', handleBookChat);
            bookInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') handleBookChat();
            });
        }
    }

    // 7. Media Universe (Swiss Design) Logic
    const mediaInput = document.getElementById('swiss-media-input');
    const state1 = document.getElementById('media-state-1');
    const state2 = document.getElementById('media-state-2');
    const state3 = document.getElementById('media-state-3');
    const state4 = document.getElementById('media-state-4');
    const videoFrame = document.getElementById('video-player-frame');
    const templateGrid = document.getElementById('template-grid');
    const templateCards = document.querySelectorAll('.template-card');
    const insightWrapper = document.getElementById('insight-markdown-wrapper');

    let currentVideoId = "";

    function extractYouTubeID(url) {
        const regExp = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
        const match = url.match(regExp);
        return (match && match[7].length == 11) ? match[7] : false;
    }

    if (mediaInput) {
        mediaInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const url = mediaInput.value.trim();
                const videoId = extractYouTubeID(url);
                
                if (!videoId) {
                    alert("Please enter a valid YouTube link.");
                    return;
                }
                
                currentVideoId = videoId;
                
                // STATE 1 -> STATE 2
                gsap.to(state1, {
                    scale: 0.95,
                    opacity: 0,
                    duration: 0.6,
                    ease: "expo.out",
                    onComplete: () => {
                        state1.classList.add('hidden');
                        state1.style.display = 'none';
                        
                        state2.classList.remove('hidden');
                        
                        // Inject iframe
                        videoFrame.innerHTML = `<iframe src="https://www.youtube.com/embed/${videoId}?autoplay=1" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
                        
                        // Animate State 2 in
                        gsap.fromTo(videoFrame, { y: -50, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: "expo.out" });
                        gsap.fromTo(templateGrid, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.8, delay: 0.2, ease: "expo.out" });
                    }
                });
            }
        });
        
        async function transmitDataToAgent(type, rawContent, currentWeek) {
            const endpoint = "http://127.0.0.1:8002/api/v1/agent/ingest";
            try {
                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ type, rawContent, currentWeek })
                });
                if (!response.ok) throw new Error("Agent refused ingest");
            } catch (error) {
                console.error("Transmission gateway encountered a fault:", error);
                revealNewAgentState("<h3>Transmission Fault</h3><p>Could not connect to the local FastAPI orchestration engine on port 8002.</p>");
            }
        }

        function startWorkspacePolling(week) {
            let checkCount = 0;
            const maxChecks = 120; // 120 seconds max timeout
            
            const interval = setInterval(async () => {
                checkCount++;
                const updateCheckUrl = `http://127.0.0.1:8002/api/v1/workspace/check?week=${week}`;
                // ... polling logic ...
            }, 1000);
        }

        const runAnalysis = async (prompt) => {
            // STATE 2 -> STATE 3
            const tl = gsap.timeline();
            tl.to(templateGrid, {
                height: 0,
                marginTop: 0,
                opacity: 0,
                duration: 0.6,
                ease: "power4.inOut",
                onComplete: () => {
                    templateGrid.style.overflow = 'hidden';
                    templateGrid.style.display = 'none';
                    
                    state3.classList.remove('hidden');
                    const liveBox = document.getElementById('live-thinking-stream');
                    const statusLabel = document.getElementById('live-status-label');
                    if (liveBox) {
                        liveBox.style.display = 'none';
                        liveBox.innerHTML = '';
                    }
                    if (statusLabel) {
                        statusLabel.textContent = "INITIALIZING BACKGROUND AGENT...";
                    }
                    gsap.fromTo(state3, { opacity: 0 }, { opacity: 1, duration: 0.4 });
                    
                    // The Ball Animation
                    gsap.to(".swiss-loader-ball", { x: 120, duration: 1.2, repeat: -1, yoyo: true, ease: "power2.inOut" });
                }
            });
            
            // Generate a unique ID for this polling session
            const sessionId = "media_" + Date.now();
            
            // Dispatch to the FastAPI backend
            await transmitDataToAgent("youtube_link", "Analyze this content context: https://youtube.com/watch?v=" + currentVideoId, sessionId);
        };


        templateCards.forEach(card => {
            card.addEventListener('click', async () => {
                const prompt = card.getAttribute('data-system-prompt');
                runAnalysis(prompt);
            });
        });

        const customPromptInput = document.getElementById('custom-prompt-input');
        if (customPromptInput) {
            customPromptInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    const promptText = customPromptInput.value.trim();
                    if (promptText) {
                        // System prompt wrapper for custom queries
                        const finalPrompt = `You are a strict Swiss analyst. The user has asked the following specific query about this transcript: "${promptText}". Please answer it accurately based only on the transcript provided.`;
                        runAnalysis(finalPrompt);
                    }
                }
            });
        }
    }

    /* ==========================================================================
       THE JOURNEY CALENDAR, REAL MONTHLY GRID & HERMES DOCTOR SUBORDINATE
       ========================================================================== */
    const calendarNode = document.getElementById('node-calendar');
    if (calendarNode) {
        // State & Persistence
        let appointments = JSON.parse(localStorage.getItem('hermes_gestational_appointments') || '[]');
        let currentFilter = 'all';
        let activeAppointmentForAction = null;

        // Current Calendar Month View State (Default to August 2026 or current date)
        const now = new Date();
        let currentYear = now.getFullYear() < 2026 ? 2026 : now.getFullYear();
        let currentMonth = now.getFullYear() < 2026 ? 7 : now.getMonth(); // 0-indexed (7 = August)
        const monthNames = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

        // DOM Elements
        const tabs = calendarNode.querySelectorAll('.calendar-tab');
        const counterBadge = document.getElementById('quest-counter-badge');
        const progressFill = document.getElementById('calendar-progress-fill');
        const totalCountPill = document.getElementById('total-count-pill');
        const timelineGrid = document.getElementById('calendar-timeline-grid');

        const btnPrevMonth = document.getElementById('btn-prev-month');
        const btnTodayMonth = document.getElementById('btn-today-month');
        const btnNextMonth = document.getElementById('btn-next-month');
        const monthYearLabel = document.getElementById('calendar-month-year-label');
        const realDaysGrid = document.getElementById('real-calendar-days');

        const btnToggleDrawer = document.getElementById('btn-toggle-add-quest');
        const addDrawer = document.getElementById('calendar-add-drawer');
        const btnCloseDrawer = document.getElementById('btn-close-drawer');
        const btnCancelAdd = document.getElementById('btn-cancel-add');
        const btnSubmitAdd = document.getElementById('btn-submit-add');

        const actionModal = document.getElementById('appointment-action-modal');
        const actionTitle = document.getElementById('action-modal-date-title');
        const actionSubtitle = document.getElementById('action-modal-date-subtitle');
        const btnActionSummarize = document.getElementById('btn-action-summarize');
        const btnActionDelete = document.getElementById('btn-action-delete');
        const btnActionClose = document.getElementById('btn-action-close');

        const subordinateModal = document.getElementById('doctor-subordinate-modal');
        const btnCloseSubordinate = document.getElementById('btn-close-subordinate');
        const subordinateTitle = document.getElementById('subordinate-modal-title');
        const subordinatePrepText = document.getElementById('subordinate-prep-text');
        const subordinateThinking = document.getElementById('subordinate-thinking-stream');
        const subordinateSummaryBox = document.getElementById('subordinate-summary-box');
        const subordinateChatStream = document.getElementById('subordinate-chat-stream');
        const subordinateChatInput = document.getElementById('subordinate-chat-input');
        const subordinateChatSend = document.getElementById('subordinate-chat-send');

        const saveAppointments = () => {
            localStorage.setItem('hermes_gestational_appointments', JSON.stringify(appointments));
            renderAll();
        };

        const updateMetrics = () => {
            const total = appointments.length;
            const completed = appointments.filter(a => a.completed).length;
            if (counterBadge) counterBadge.textContent = `APPOINTMENTS SCHEDULED: ${total}`;
            if (totalCountPill) totalCountPill.textContent = total;
            if (progressFill && total > 0) {
                const percent = Math.round((completed / total) * 100);
                gsap.to(progressFill, { width: `${percent}%`, duration: 0.5, ease: 'power2.out' });
            } else if (progressFill) {
                gsap.to(progressFill, { width: `0%`, duration: 0.5 });
            }
        };

        // 1. Render Real Monthly Calendar Grid
        const renderCalendarGrid = () => {
            if (!realDaysGrid || !monthYearLabel) return;
            monthYearLabel.textContent = `${monthNames[currentMonth]} ${currentYear}`;
            realDaysGrid.innerHTML = '';

            const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
            const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

            // Empty slots for days before the 1st of the month
            for (let i = 0; i < firstDayIndex; i++) {
                const emptyCell = document.createElement('div');
                emptyCell.className = 'calendar-day-cell empty-day';
                realDaysGrid.appendChild(emptyCell);
            }

            // Days of the month
            for (let day = 1; day <= daysInMonth; day++) {
                const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const cell = document.createElement('div');
                cell.className = 'calendar-day-cell';
                if (
                    day === now.getDate() &&
                    currentMonth === now.getMonth() &&
                    currentYear === now.getFullYear()
                ) {
                    cell.classList.add('today-cell');
                }

                // Header inside cell
                const dayHeader = document.createElement('div');
                dayHeader.style.display = 'flex';
                dayHeader.style.justifyContent = 'space-between';
                dayHeader.style.alignItems = 'center';

                const numSpan = document.createElement('span');
                numSpan.className = 'day-number';
                numSpan.textContent = day;
                dayHeader.appendChild(numSpan);
                cell.appendChild(dayHeader);

                // Check for saved appointments on this date
                const dayApps = appointments.filter(a => a.dateStr === dateStr || a.dateStr === `${monthNames[currentMonth]} ${day}, ${currentYear}` || (a.weekStr && a.weekStr.includes(dateStr)));
                if (dayApps.length > 0) {
                    const badgeContainer = document.createElement('div');
                    dayApps.forEach(app => {
                        const badge = document.createElement('div');
                        badge.className = `day-badge ${app.completed ? 'completed-badge' : ''}`;
                        badge.innerHTML = `<span>${app.completed ? '✓' : '📅'}</span> ${app.title}`;
                        badgeContainer.appendChild(badge);
                    });
                    cell.appendChild(badgeContainer);
                } else {
                    const emptyPrompt = document.createElement('div');
                    emptyPrompt.className = 'empty-day-prompt';
                    emptyPrompt.style.fontSize = '0.72rem';
                    emptyPrompt.style.color = '#94A3B8';
                    emptyPrompt.style.fontWeight = '500';
                    emptyPrompt.style.marginTop = 'auto';
                    emptyPrompt.style.lineHeight = '1.3';
                    emptyPrompt.innerHTML = '+ Click to schedule<br>or format notes';
                    cell.appendChild(emptyPrompt);
                }

                // Click handler on date cell
                cell.addEventListener('click', () => {
                    if (dayApps.length > 0) {
                        // Date has an existing appointment -> Open Action Modal with Summarizer & Delete options
                        openActionModal(dayApps[0]);
                    } else {
                        // No appointment -> Open Add Drawer pre-filled with this date!
                        openAddDrawer(dateStr);
                    }
                });

                realDaysGrid.appendChild(cell);
            }
        };

        // 2. Render Timeline List View
        const renderTimelineList = () => {
            if (!timelineGrid) return;
            timelineGrid.innerHTML = '';

            const filtered = appointments.filter(app => {
                if (currentFilter === 'all') return true;
                return app.trimester === currentFilter;
            });

            if (filtered.length === 0) {
                timelineGrid.innerHTML = `
                    <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; background: #F8FAFC; border: 1px dashed #CBD5E1; border-radius: 12px; color: #64748B;">
                        <div style="font-size: 2.5rem; margin-bottom: 12px;">🗓️</div>
                        <h4 class="swiss-subtitle" style="margin: 0 0 6px; color: #0F172A; font-weight: 600;">No Appointments Scheduled Yet</h4>
                        <p class="swiss-label-micro" style="margin: 0;">Click any date on the calendar above or click '+ ADD APPOINTMENT / QUEST' to start organizing your gestational timeline.</p>
                    </div>
                `;
                return;
            }

            filtered.forEach(app => {
                const triLabel = app.trimester === 't1' ? 'TRIMESTER 1' : app.trimester === 't2' ? 'TRIMESTER 2' : 'TRIMESTER 3';
                const pillClass = app.trimester === 't1' ? 'pill-t1' : app.trimester === 't2' ? 'pill-t2' : 'pill-t3';

                const card = document.createElement('div');
                card.className = `quest-card ${app.completed ? 'quest-completed' : ''}`;
                card.style.cursor = 'pointer';
                card.innerHTML = `
                    <div class="quest-card-header">
                        <div class="quest-meta-pills">
                            <span class="quest-pill ${pillClass}">${triLabel}</span>
                            <span class="quest-pill pill-week">${app.weekStr || app.dateStr || 'APPOINTMENT'}</span>
                            <span class="quest-pill pill-highlight">MY APPOINTMENT</span>
                        </div>
                        <div style="display: flex; gap: 8px;">
                            <button class="quest-toggle-btn ${app.completed ? 'btn-completed' : 'btn-pending'}" data-toggle-complete="true">
                                <span class="toggle-check">${app.completed ? '✓' : '○'}</span> ${app.completed ? 'COMPLETED' : 'MARK COMPLETED'}
                            </button>
                            <button class="swiss-btn-small" style="padding: 6px 12px; background: #0F172A; color: #FFFFFF;" data-open-actions="true">
                                ⚙️ OPTIONS
                            </button>
                        </div>
                    </div>
                    <h3 class="quest-title" style="margin-top: 12px;">${app.title}</h3>
                    <p class="quest-desc" style="color: #475569;">${app.notes || 'No specific questions or symptoms noted.'}</p>
                    <div class="quest-checklist" style="margin-top: 16px; padding-top: 12px; border-top: 1px solid #E2E8F0; display: flex; justify-content: space-between; align-items: center;">
                        <span class="swiss-label-micro" style="color: #D97706; font-weight: 700;">CLICK CARD OR OPTIONS FOR AI DOCTOR SUBORDINATE & DELETION</span>
                        <span style="font-size: 0.9rem; font-weight: 600; color: #0F172A;">→</span>
                    </div>
                `;

                // Handle complete toggle button click
                const toggleBtn = card.querySelector('[data-toggle-complete="true"]');
                if (toggleBtn) {
                    toggleBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        app.completed = !app.completed;
                        saveAppointments();
                    });
                }

                // Handle options button or card click
                card.addEventListener('click', () => {
                    openActionModal(app);
                });

                timelineGrid.appendChild(card);
            });
        };

        const renderAll = () => {
            renderCalendarGrid();
            renderTimelineList();
            updateMetrics();
        };

        // Month Navigation Buttons
        if (btnPrevMonth) {
            btnPrevMonth.addEventListener('click', () => {
                currentMonth--;
                if (currentMonth < 0) {
                    currentMonth = 11;
                    currentYear--;
                }
                renderCalendarGrid();
            });
        }
        if (btnNextMonth) {
            btnNextMonth.addEventListener('click', () => {
                currentMonth++;
                if (currentMonth > 11) {
                    currentMonth = 0;
                    currentYear++;
                }
                renderCalendarGrid();
            });
        }
        if (btnTodayMonth) {
            btnTodayMonth.addEventListener('click', () => {
                currentMonth = now.getMonth();
                currentYear = now.getFullYear();
                renderCalendarGrid();
            });
        }

        // Tab Filtering System
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                tabs.forEach(t => t.classList.remove('tab-active'));
                tab.classList.add('tab-active');
                currentFilter = tab.getAttribute('data-filter') || 'all';
                renderTimelineList();
            });
        });

        // 3. Add Drawer Helpers
        const openAddDrawer = (prefillDate = '') => {
            if (!addDrawer) return;
            const weekInput = document.getElementById('quest-input-week');
            const titleInput = document.getElementById('quest-input-title');
            if (weekInput && prefillDate) weekInput.value = prefillDate;
            addDrawer.classList.remove('hidden');
            gsap.fromTo(addDrawer, { opacity: 0, height: 0, padding: 0 }, { opacity: 1, height: 'auto', padding: 24, duration: 0.4, ease: 'power3.out' });
            if (titleInput) titleInput.focus();
        };

        const closeAddDrawer = () => {
            if (!addDrawer) return;
            gsap.to(addDrawer, { opacity: 0, height: 0, padding: 0, duration: 0.3, ease: 'power2.in', onComplete: () => {
                addDrawer.classList.add('hidden');
            } });
        };

        if (btnToggleDrawer) btnToggleDrawer.addEventListener('click', () => {
            activeAppointmentForAction = null;
            const titleInput = document.getElementById('quest-input-title');
            const weekInput = document.getElementById('quest-input-week');
            const notesInput = document.getElementById('quest-input-notes');
            if (titleInput) titleInput.value = '';
            if (weekInput) weekInput.value = '';
            if (notesInput) notesInput.value = '';
            openAddDrawer('');
        });
        if (btnCloseDrawer) btnCloseDrawer.addEventListener('click', closeAddDrawer);
        if (btnCancelAdd) btnCancelAdd.addEventListener('click', closeAddDrawer);

        // Formatted Notes Toolbar Quick-Actions
        const formatButtons = document.querySelectorAll('.btn-format-insert');
        formatButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const notesInput = document.getElementById('quest-input-notes');
                if (!notesInput) return;
                const format = btn.getAttribute('data-format');
                let insertText = '';
                if (format === 'bullet') insertText = '• Key Note: \n';
                else if (format === 'number') insertText = '1. Checkup Item: \n';
                else if (format === 'question') insertText = '❓ Question for Doctor: \n';
                else if (format === 'symptom') insertText = '⚠️ Experienced Symptom: \n';

                const start = notesInput.selectionStart || notesInput.value.length;
                const end = notesInput.selectionEnd || notesInput.value.length;
                notesInput.value = notesInput.value.substring(0, start) + insertText + notesInput.value.substring(end);
                notesInput.focus();
                notesInput.selectionStart = notesInput.selectionEnd = start + insertText.length;
            });
        });

        // Submit or Update Appointment
        if (btnSubmitAdd) {
            btnSubmitAdd.addEventListener('click', () => {
                const titleInput = document.getElementById('quest-input-title');
                const weekInput = document.getElementById('quest-input-week');
                const triSelect = document.getElementById('quest-input-trimester');
                const notesInput = document.getElementById('quest-input-notes');

                const title = titleInput ? titleInput.value.trim() : '';
                const weekStr = weekInput ? weekInput.value.trim() : '';
                const trimester = triSelect ? triSelect.value : 't2';
                const notes = notesInput ? notesInput.value.trim() : '';

                if (!title) {
                    alert('Please enter an appointment title or doctor name.');
                    return;
                }

                let dateStr = weekStr;
                if (!dateStr || !dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
                    dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-15`;
                }

                if (activeAppointmentForAction) {
                    // Update existing appointment
                    activeAppointmentForAction.title = title;
                    activeAppointmentForAction.dateStr = dateStr;
                    activeAppointmentForAction.weekStr = weekStr || dateStr;
                    activeAppointmentForAction.trimester = trimester;
                    activeAppointmentForAction.notes = notes;
                    activeAppointmentForAction = null;
                } else {
                    // Create new appointment
                    const newApp = {
                        id: Date.now() + Math.random(),
                        title,
                        dateStr,
                        weekStr: weekStr || dateStr,
                        trimester,
                        notes,
                        completed: false
                    };
                    appointments.unshift(newApp);
                    
                    // Log the new appointment to Interactive Memory
                    fetch('http://127.0.0.1:8002/api/v1/memory/log-interaction', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ 
                            interaction_type: 'add_appointment', 
                            metadata: { title, weekStr, notes, trimester }
                        })
                    }).catch(e => console.error("Memory Log Error:", e));
                }

                saveAppointments();

                if (titleInput) titleInput.value = '';
                if (weekInput) weekInput.value = '';
                if (notesInput) notesInput.value = '';
                closeAddDrawer();
            });
        }

        // 4. Appointment Action Modal (Options: AI Doctor Subordinate vs Delete vs Edit)
        const openActionModal = (app) => {
            if (!actionModal) return;
            activeAppointmentForAction = app;
            if (actionTitle) actionTitle.textContent = app.title;
            if (actionSubtitle) actionSubtitle.textContent = `Date: ${app.dateStr || app.weekStr} • Trimester: ${app.trimester.toUpperCase()}`;
            actionModal.classList.remove('hidden');
            gsap.fromTo(actionModal.children[0], { opacity: 0, scale: 0.9, y: 20 }, { opacity: 1, scale: 1, y: 0, duration: 0.3, ease: 'back.out(1.5)' });
        };

        const closeActionModal = () => {
            if (!actionModal) return;
            actionModal.classList.add('hidden');
        };

        if (btnActionClose) btnActionClose.addEventListener('click', () => {
            closeActionModal();
            activeAppointmentForAction = null;
        });

        if (btnActionDelete) {
            btnActionDelete.addEventListener('click', () => {
                if (!activeAppointmentForAction) return;
                appointments = appointments.filter(a => a.id !== activeAppointmentForAction.id);
                saveAppointments();
                closeActionModal();
                activeAppointmentForAction = null;
            });
        }

        const btnActionEdit = document.getElementById('btn-action-edit');
        if (btnActionEdit) {
            btnActionEdit.addEventListener('click', () => {
                if (!activeAppointmentForAction) return;
                const targetApp = activeAppointmentForAction;
                closeActionModal();
                
                const titleInput = document.getElementById('quest-input-title');
                const weekInput = document.getElementById('quest-input-week');
                const triSelect = document.getElementById('quest-input-trimester');
                const notesInput = document.getElementById('quest-input-notes');
                if (titleInput) titleInput.value = targetApp.title || '';
                if (weekInput) weekInput.value = targetApp.weekStr || targetApp.dateStr || '';
                if (triSelect) triSelect.value = targetApp.trimester || 't2';
                if (notesInput) notesInput.value = targetApp.notes || '';
                
                openAddDrawer(targetApp.dateStr || targetApp.weekStr);
            });
        }

        if (btnActionSummarize) {
            btnActionSummarize.addEventListener('click', () => {
                if (!activeAppointmentForAction) return;
                const targetApp = activeAppointmentForAction;
                closeActionModal();
                openDoctorSubordinateModal(targetApp);
            });
        }

        // 5. Hermes AI Doctor Subordinate Workflow (`🩺 AI Doctor Subordinate / Summarizer`)
        const openDoctorSubordinateModal = async (app) => {
            if (!subordinateModal) return;
            subordinateModal.classList.remove('hidden');
            gsap.fromTo(subordinateModal.children[0], { opacity: 0, scale: 0.94, y: 30 }, { opacity: 1, scale: 1, y: 0, duration: 0.4, ease: 'power3.out' });

            if (subordinateTitle) subordinateTitle.textContent = `Consultation Brief: ${app.title}`;
            if (subordinatePrepText) subordinatePrepText.textContent = app.notes || 'No specific symptoms or preparation notes recorded.';
            
            // Render existing chat history
            if (subordinateChatStream) {
                subordinateChatStream.innerHTML = '';
                if (app.chatHistory && app.chatHistory.length > 0) {
                    app.chatHistory.forEach(msg => {
                        const el = document.createElement('div');
                        el.className = msg.role === 'user' ? 'subordinate-msg-user' : 'subordinate-msg-agent';
                        if (msg.role === 'user') {
                            el.textContent = msg.content;
                        } else {
                            el.innerHTML = typeof marked !== 'undefined' ? marked.parse(msg.content) : msg.content.replace(/\\n/g, '<br>');
                        }
                        subordinateChatStream.appendChild(el);
                    });
                    // Ensure scrolling down after rendering
                    setTimeout(() => { subordinateChatStream.scrollTop = subordinateChatStream.scrollHeight; }, 50);
                }
            }

            if (subordinateThinking) {
                subordinateThinking.style.display = 'none';
                subordinateThinking.textContent = '';
            }

            if (app.cachedSummary) {
                if (subordinateSummaryBox) subordinateSummaryBox.innerHTML = typeof marked !== 'undefined' ? marked.parse(app.cachedSummary) : app.cachedSummary.replace(/\\n/g, '<br>');
                return; // Skip regeneration
            }

            if (subordinateSummaryBox) subordinateSummaryBox.innerHTML = `<div style="color: #64748B; font-style: italic;">🩺 Hermes Agentic Subordinate is reviewing patient symptoms, cross-referencing clinical guidelines, and generating consultation brief...</div>`;

            // Execute live streaming workflow via local gemma4:12b
            try {
                const endpoint = typeof MODEL_NAME !== 'undefined' && MODEL_NAME === 'gemma4:12b' ? '/api/chat' : '/v1/chat/completions';
                const prompt = `You are Hermes, an expert medical AI subordinate and consultation assistant for both the patient (expectant mother) and her OB-GYN doctor.
The patient has scheduled an appointment: "${app.title}" on date/week: "${app.dateStr || app.weekStr}" (${app.trimester.toUpperCase()}).
Her recorded preparation notes, symptoms, and initial questions are:
"""
${app.notes || 'Routine obstetric checkup.'}
"""

Execute your agentic workflow and output a professional, high-yield Medical Consultation Brief formatted in clean Markdown with the following EXACT sections:

### 📋 Executive Medical Summary for Doctor
(Synthesize the patient's reported symptoms and timeline into a concise, professional clinical briefing for the physician.)

### 🎯 Refined & Enhanced Questions for the Doctor
(Transform the patient's raw notes/questions into 3-5 sharp, high-yield, clinically exact questions she should ask during this visit to ensure zero blind spots.)

### ⚠️ Key Clinical Checks & Red Flags Not to Miss
(Highlight key vitals, lab checks, or gestational warning signs relevant to this specific checkup.)`;

                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        model: typeof MODEL_NAME !== 'undefined' ? MODEL_NAME : 'gemma4:12b',
                        messages: [{ role: 'user', content: prompt }],
                        stream: true
                    })
                });

                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let fullThinking = '';
                let fullContent = '';
                subordinateSummaryBox.innerHTML = '';

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    const chunk = decoder.decode(value, { stream: true });
                    const lines = chunk.split('\n');

                    for (const line of lines) {
                        const trimmed = line.trim();
                        if (!trimmed || !trimmed.startsWith('data: ')) continue;
                        const dataStr = trimmed.slice(6);
                        if (dataStr === '[DONE]') break;

                        try {
                            const parsed = JSON.parse(dataStr);
                            if (parsed.message && parsed.message.thinking) {
                                fullThinking += parsed.message.thinking;
                            } else if (parsed.choices && parsed.choices[0] && parsed.choices[0].delta) {
                                const delta = parsed.choices[0].delta;
                                if (delta.reasoning || delta.thinking) {
                                    fullThinking += (delta.reasoning || delta.thinking);
                                }
                                if (delta.content) {
                                    fullContent += delta.content;
                                }
                            } else if (parsed.message && parsed.message.content) {
                                fullContent += parsed.message.content;
                            }
                        } catch (e) {
                            // ignore partial JSON across chunks
                        }

                        // Live update thinking box right on screen
                        if (fullThinking && subordinateThinking) {
                            subordinateThinking.style.display = 'block';
                            subordinateThinking.textContent = `- thinking\n${fullThinking}`;
                            subordinateThinking.scrollTop = subordinateThinking.scrollHeight;
                        }

                        // Live update summary output box right on screen
                        if (fullContent && subordinateSummaryBox) {
                            subordinateSummaryBox.innerHTML = typeof marked !== 'undefined' ? marked.parse(fullContent) : fullContent.replace(/\n/g, '<br>');
                        }
                    }
                }
                
                // Cache the generated summary and save to persist it
                app.cachedSummary = fullContent;
                saveAppointments();

            } catch (err) {
                console.error('Hermes Subordinate Error:', err);
                if (subordinateSummaryBox) {
                    subordinateSummaryBox.innerHTML = `
                        <div style="color: #EF4444; font-weight: 600;">⚠️ Could not connect to local Hermes AI model (${err.message}).</div>
                        <p style="margin-top: 8px;">Please ensure your local model server (Ollama/Gemma) is running on port 11434 and refresh.</p>
                    `;
                }
            }
        };

        if (btnCloseSubordinate) {
            btnCloseSubordinate.addEventListener('click', () => {
                if (!subordinateModal) return;
                gsap.to(subordinateModal.children[0], { opacity: 0, scale: 0.94, y: 20, duration: 0.3, ease: 'power2.in', onComplete: () => {
                    subordinateModal.classList.add('hidden');
                } });
            });
        }

        // 6. Interactive Consultation Chatbot (`#subordinate-chat-send`)
        const handleSubordinateChat = async () => {
            if (!subordinateChatInput || !subordinateChatStream) return;
            const query = subordinateChatInput.value.trim();
            if (!query) return;

            // Render user/doctor message
            const userEl = document.createElement('div');
            userEl.className = 'subordinate-msg-user';
            userEl.textContent = query;
            subordinateChatStream.appendChild(userEl);
            subordinateChatInput.value = '';
            subordinateChatStream.scrollTop = subordinateChatStream.scrollHeight;

            // Render agent thinking box
            const thinkEl = document.createElement('div');
            thinkEl.className = 'book-thinking-box';
            thinkEl.style.display = 'none';
            subordinateChatStream.appendChild(thinkEl);

            // Render agent response box
            const replyEl = document.createElement('div');
            replyEl.className = 'subordinate-msg-agent';
            replyEl.textContent = '🩺 Agent reasoning...';
            subordinateChatStream.appendChild(replyEl);
            subordinateChatStream.scrollTop = subordinateChatStream.scrollHeight;

            try {
                const endpoint = typeof MODEL_NAME !== 'undefined' && MODEL_NAME === 'gemma4:12b' ? '/api/chat' : '/v1/chat/completions';
                const chatPrompt = `You are Hermes, the AI Medical Subordinate currently assisting in a consultation between an expectant mother and her doctor.
Context Brief: "${subordinateTitle ? subordinateTitle.textContent : 'Consultation'}"
Patient Notes: "${subordinatePrepText ? subordinatePrepText.textContent : ''}"

The user (Doctor or Patient) just asked: "${query}"
Answer with clinical precision, clear Swiss typography formatting, and actionable obstetric guidance.`;

                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        model: typeof MODEL_NAME !== 'undefined' ? MODEL_NAME : 'gemma4:12b',
                        messages: [{ role: 'user', content: chatPrompt }],
                        stream: true
                    })
                });

                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let fullThink = '';
                let fullText = '';
                replyEl.textContent = '';

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    const chunk = decoder.decode(value, { stream: true });
                    const lines = chunk.split('\n');

                    for (const line of lines) {
                        const trimmed = line.trim();
                        if (!trimmed || !trimmed.startsWith('data: ')) continue;
                        const dataStr = trimmed.slice(6);
                        if (dataStr === '[DONE]') break;

                        try {
                            const parsed = JSON.parse(dataStr);
                            if (parsed.message && parsed.message.thinking) {
                                fullThink += parsed.message.thinking;
                            } else if (parsed.choices && parsed.choices[0] && parsed.choices[0].delta) {
                                const delta = parsed.choices[0].delta;
                                if (delta.reasoning || delta.thinking) {
                                    fullThink += (delta.reasoning || delta.thinking);
                                }
                                if (delta.content) {
                                    fullText += delta.content;
                                }
                            } else if (parsed.message && parsed.message.content) {
                                fullText += parsed.message.content;
                            }
                        } catch (e) {
                            // ignore partial JSON across chunks
                        }

                        if (fullThink) {
                            thinkEl.style.display = 'block';
                            thinkEl.textContent = `- thinking\n${fullThink}`;
                            subordinateChatStream.scrollTop = subordinateChatStream.scrollHeight;
                        }
                        if (fullText) {
                            replyEl.innerHTML = typeof marked !== 'undefined' ? marked.parse(fullText) : fullText.replace(/\n/g, '<br>');
                            subordinateChatStream.scrollTop = subordinateChatStream.scrollHeight;
                        }
                    }
                }
                
                // Log the doctor subordinate chat to Interactive Memory
                fetch('http://127.0.0.1:8002/api/v1/memory/log-chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ user_message: query, assistant_message: fullText })
                }).catch(e => console.error("Memory Log Error:", e));
                
                // Persist chat to local storage on the appointment object
                if (activeAppointmentForAction) {
                    if (!activeAppointmentForAction.chatHistory) activeAppointmentForAction.chatHistory = [];
                    activeAppointmentForAction.chatHistory.push({ role: 'user', content: query });
                    activeAppointmentForAction.chatHistory.push({ role: 'assistant', content: fullText });
                    saveAppointments();
                }
                
            } catch (err) {
                console.error('Subordinate Chat Error:', err);
                replyEl.textContent = `⚠️ Error answering: ${err.message}`;
            }
        };

        if (subordinateChatSend) subordinateChatSend.addEventListener('click', handleSubordinateChat);
        if (subordinateChatInput) {
            subordinateChatInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') handleSubordinateChat();
            });
        }

        // Initialize Calendar & Timeline on startup
        renderAll();
    }
});

// --- Premium Ingestion Client Core (Orchestration Engine Binding) ---

async function transmitDataToAgent(type, rawContent, currentWeek) {
    const endpoint = "http://127.0.0.1:8002/api/v1/agent/ingest";
    
    const payload = {
        source_type: type, // "youtube_link", "medical_pdf", "raw_journal"
        content_raw: rawContent,
        metadata: {
            week: currentWeek,
            timestamp: new Date().toISOString()
        }
    };

    // Transition the active workspace card into a clean processing state via GSAP
    const activeCard = document.querySelector(".active-card-content");
    if (activeCard) {
        gsap.to(activeCard, {
            opacity: 0.3,
            scale: 0.99,
            duration: 0.4,
            ease: "power2.inOut"
        });
    }

    try {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        
        const initialStatus = await response.json();
        if (initialStatus.status === "queued") {
            startWorkspacePolling(currentWeek);
        }
    } catch (error) {
        console.error("Transmission gateway encountered a fault:", error);
        revealNewAgentState("<h3>Transmission Fault</h3><p>Could not connect to the local FastAPI orchestration engine on port 8002.</p>");
    }
}

function startWorkspacePolling(week) {
    let checkCount = 0;
    const maxChecks = 120; // 120 seconds max timeout
    
    const interval = setInterval(async () => {
        checkCount++;
        const updateCheckUrl = `http://127.0.0.1:8002/api/v1/workspace/check?week=${week}`;
        
        try {
            const res = await fetch(updateCheckUrl);
            if (res.status === 200) {
                const updatedState = await res.json();
                clearInterval(interval);
                
                // Animate the workspace into focus using a premium horizontal wipe reveal
                revealNewAgentState(updatedState.clinical_brief_html || "<h3>Analysis Complete</h3><p>Data was processed successfully but no HTML content was returned.</p>");
            }
        } catch (e) {
            // Silently maintain the worker interval loop (404 means not ready)
        }

        if (checkCount >= maxChecks) {
            clearInterval(interval);
            console.warn("Agent execution monitoring timed out.");
            revealNewAgentState("<h3>Analysis Timeout</h3><p>The local agent exceeded the maximum processing time.</p>");
        }
    }, 1000);
}

function revealNewAgentState(htmlContent) {
    const displayTarget = document.getElementById("insight-markdown-wrapper") || document.querySelector(".insight-markdown-wrapper");
    if (!displayTarget) return;
    
    // Wrap in swiss formatting
    displayTarget.innerHTML = `<div class="swiss-body">${htmlContent}</div>`;
    
    // If we were in state 3 (Media universe), transition to state 4
    const s3 = document.getElementById('media-state-3');
    const s4 = document.getElementById('media-state-4');
    if (s3 && s4 && !s3.classList.contains('hidden')) {
        gsap.to(s3, { opacity: 0, duration: 0.4, onComplete: () => {
            s3.classList.add('hidden');
            s4.classList.remove('hidden');
            gsap.fromTo(s4, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "power2.out" });
            
            // Elevate element visual styling using a crisp typography fade transition
            gsap.fromTo(displayTarget,
                { opacity: 0, y: 15, filter: "blur(4px)" },
                { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.6, delay: 0.2, ease: "power3.out" }
            );
        }});
    } else {
        // Standard reveal
        gsap.fromTo(displayTarget,
            { opacity: 0, y: 15, filter: "blur(4px)" },
            { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.6, ease: "power3.out" }
        );
    }
}

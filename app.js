/**
 * App.js - Vanilla JS AI Chatbot
 * This project strictly uses Vanilla JavaScript (ES6+), without frameworks.
 * It integrates with the OpenAI API, manages local state, and handles UI mapping.
 */

// --- Constants & Global Scope ---
// Using an IIFE or modules is good practice; here we rely on type="module" in HTML
// to keep scope local.

// Keys for persistence
const API_KEY_STORAGE = 'openai_api_key'; // For sessionStorage (Security requirement)
const CHAT_HISTORY_STORAGE = 'chat_sessions'; // For localStorage (Persistence requirement)

// DOM Elements
const elements = {
    apiKeyInput: document.getElementById('api-key-input'),
    saveKeyBtn: document.getElementById('save-key-btn'),
    
    chatWindow: document.getElementById('chat-window'),
    chatForm: document.getElementById('chat-form'),
    messageInput: document.getElementById('message-input'),
    modelSelector: document.getElementById('model-selector'),
    imageModelSelector: document.getElementById('image-model-selector'),
    summarizeBtn: document.getElementById('summarize-btn'),
    lectureBtn: document.getElementById('lecture-btn'),
    
    sidebarList: document.getElementById('chat-categories-list'),
    newChatBtn: document.getElementById('new-chat-btn')
};

// Global State
let currentSessionId = null;
let activeMessages = []; // The actual message payload sent to OpenAI API
let isGenerating = false; // Prevent multiple requests at once
// We structure the chat history as an object:
// { [sessionId]: { title: 'New Chat', category: 'Uncategorized', messages: [ {role, content, timestamp} ] } }

// --- Initialization ---

/**
 * Bootstraps the application on load
 */
function initApp() {
    console.log("Initializing AI Chatbot for Hashim...");

    // 1. Check for API key in Session Storage securely
    const storedKey = sessionStorage.getItem(API_KEY_STORAGE);
    if (storedKey) {
        elements.apiKeyInput.value = storedKey; // Pre-fill, but we might want to hide the actual key later. it's type="password".
        // Fetch models immediately if key exists
        fetchAvailableModels(storedKey);
    }

    // 2. Load Chat History from Local Storage
    loadChatHistory();
    
    // 3. Start a new chat if none is active
    startNewChat();

    // 4. Attach Event Listeners
    attachEventListeners();
}

/**
 * Attaches DOM event listeners
 */
function attachEventListeners() {
    // API Key Save Event
    elements.saveKeyBtn.addEventListener('click', () => {
        const key = elements.apiKeyInput.value.trim();
        if (key) {
            sessionStorage.setItem(API_KEY_STORAGE, key);
            alert('API Key securely saved to session storage. Fetching eligible models...');
            fetchAvailableModels(key);
        } else {
            sessionStorage.removeItem(API_KEY_STORAGE);
            alert('API Key cleared.');
        }
    });

    // Form Submit (Send Message)
    elements.chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        handleUserSubmit();
    });

    // Enter key to submit (without Shift)
    elements.messageInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault(); // Prevent newline
            handleUserSubmit();
        }
    });

    // New Chat Button
    elements.newChatBtn.addEventListener('click', startNewChat);

    // Summarize & Lecture Buttons
    elements.summarizeBtn.addEventListener('click', handleSummarizeClick);
    elements.lectureBtn.addEventListener('click', handleGenerateLecture);
}

// --- State Management ---

/**
 * Starts a fresh chat session.
 */
function startNewChat() {
    currentSessionId = 'session_' + Date.now();
    activeMessages = [
        // Optional system prompt injection here if needed
        { role: 'system', content: 'You are a helpful AI assistant. Always address the user as Hashim.'}
    ];
    
    // Clear UI
    elements.chatWindow.innerHTML = `
        <div class="system-message">
            Welcome, Hashim! Please enter your OpenAI API key to start chatting.
        </div>
    `;
    
    // Reset summarize and lecture buttons
    elements.summarizeBtn.disabled = true;
    elements.lectureBtn.disabled = true;

    // Create session in local storage
    saveSessionToLocal(currentSessionId, {
        title: 'New Chat',
        category: 'Uncategorized',
        messages: [] // We only save the display messages, not the system prompt
    });

    renderSidebar();
}

/**
 * Saves a specific session to localStorage.
 */
function saveSessionToLocal(id, data) {
    let history = JSON.parse(localStorage.getItem(CHAT_HISTORY_STORAGE)) || {};
    history[id] = data;
    localStorage.setItem(CHAT_HISTORY_STORAGE, JSON.stringify(history));
}

/**
 * Loads and renders chat history in sidebar from localStorage.
 */
function loadChatHistory() {
    renderSidebar();
}

function renderSidebar() {
    elements.sidebarList.innerHTML = '';
    const history = JSON.parse(localStorage.getItem(CHAT_HISTORY_STORAGE)) || {};
    
    // Sort reverse chronological (newest top)
    const sortedKeys = Object.keys(history).sort((a,b) => b.localeCompare(a));
    
    // Group sessions by category
    const groupedCategories = {};

    sortedKeys.forEach(id => {
        const session = history[id];
        // Skip completely empty new chats unless it's the current one
        if (session.messages.length === 0 && id !== currentSessionId) return;

        const categoryName = session.category || 'Uncategorized';
        if (!groupedCategories[categoryName]) {
            groupedCategories[categoryName] = [];
        }
        groupedCategories[categoryName].push({ id, ...session });
    });

    // Render accordions for each category
    Object.keys(groupedCategories).sort().forEach(categoryName => {
        const sessions = groupedCategories[categoryName];
        
        // Create the <details> accordion element
        const detailsEl = document.createElement('details');
        detailsEl.className = 'category-accordion';
        
        // By default, open the accordion that contains the current session
        const hasActiveSession = sessions.some(s => s.id === currentSessionId);
        if (hasActiveSession) {
            detailsEl.setAttribute('open', '');
        }

        const summaryEl = document.createElement('summary');
        summaryEl.textContent = categoryName;
        detailsEl.appendChild(summaryEl);

        // Render individual session items inside the accordion
        sessions.forEach(session => {
            const div = document.createElement('div');
            div.className = `category-item ${session.id === currentSessionId ? 'active' : ''}`;
            
            div.innerHTML = `
                <span class="chat-snippet">${session.title}</span>
            `;
            
            div.addEventListener('click', () => swapToSession(session.id));
            detailsEl.appendChild(div);
        });

        elements.sidebarList.appendChild(detailsEl);
    });
}

function swapToSession(id) {
    const history = JSON.parse(localStorage.getItem(CHAT_HISTORY_STORAGE)) || {};
    if (!history[id]) return;

    currentSessionId = id;
    const session = history[id];

    // Reconstruct activeMessages array for OpenAI API (re-add system prompt)
    activeMessages = [
        { role: 'system', content: 'You are a helpful AI assistant. Always address the user as Hashim.' }
    ];
    
    // Clear display
    elements.chatWindow.innerHTML = '';
    
    // Check if we need to enable summarize & lecture buttons (>= 1 user msg/bot pair)
    const isDisabled = session.messages.length === 0;
    elements.summarizeBtn.disabled = isDisabled;
    elements.lectureBtn.disabled = isDisabled;

    // Re-render historical messages
    let lastSender = null;
    let groupIndex = 0; // Helps grouping visual bubbles
    
    // To implement flushed consecutive bubbles (first-in-group, etc.),
    // We will do a full render loop in the next steps. For now, placeholders:
    session.messages.forEach(msg => {
       renderMessageNode(msg.content, msg.role, msg.timestamp, true);
       activeMessages.push({ role: msg.role === 'user' ? 'user' : 'assistant', content: msg.content});
    });

    renderSidebar();
    scrollToBottom();
}

// --- Chat Operations ---

async function handleUserSubmit() {
    const content = elements.messageInput.value.trim();
    if (!content || isGenerating) return;

    // Fast fail if no key
    const apiKey = sessionStorage.getItem(API_KEY_STORAGE);
    if (!apiKey) {
        alert("Please save your OpenAI API Key first.");
        elements.apiKeyInput.focus();
        return;
    }

    // 1. Update UI and State instantly for the User message
    elements.messageInput.value = '';
    isGenerating = true;
    
    const timestamp = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    
    // Add to display UI
    renderMessageNode(content, 'user', timestamp, true);
    scrollToBottom();
    
    // Enable summarize and lecture
    elements.summarizeBtn.disabled = false;
    elements.lectureBtn.disabled = false;

    // Save user message to persistent local storage
    persistMessageToLocal(currentSessionId, { role: 'user', content, timestamp });

    // 2. Identify Intent: Image Generation vs Text Chat
    // The Intent Interceptor (Traffic Cop)
    const lowerContent = content.toLowerCase();
    
    // More robust regex to handle typos like 'generation an image', 'draw an image', etc.
    const imageIntentRegex = /(?:generat(?:e|ing|ion)|draw|create|make)\s+(?:me\s+)?(?:an?\s+)?(?:image|picture|photo|drawing)/i;
    let isImageRequest = false;
    
    if (/^\/image/i.test(lowerContent) || imageIntentRegex.test(lowerContent)) {
        isImageRequest = true;
    }

    // The Branching Logic (Strict Separation)
    if (isImageRequest) {
        // --- Image Generation Logic (Bypass Streaming) ---
        
        // Prepare Bot Placeholder with pulsing state
        const placeholderId = 'loading-' + Date.now();
        const botTimestamp = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        
        // Show pulsing generating state
        renderMessageNode("<span class='pulsing-generating'>Generating image...</span>", 'bot', botTimestamp, true, placeholderId);
        scrollToBottom();
        
        try {
            // Extract the actual prompt (e.g., remove the trigger phrase)
            let imagePrompt = content;
            if (/^\/image/i.test(lowerContent)) {
                imagePrompt = content.replace(/^\/image\s*/i, '').trim();
            } else {
                imagePrompt = content.replace(/(?:please\s+)?(?:generat(?:e|ing|ion)|draw|create|make)\s+(?:me\s+)?(?:an?\s+)?(?:image|picture|photo|drawing)\s*(?:of\s*)?/i, '').trim();
            }

            // Fallback if prompt is effectively empty after stripping keywords
            if (!imagePrompt) {
                imagePrompt = "A beautiful dark cyberpunk cityscape.";
            }
            
            // Make a POST request specifically to https://api.openai.com/v1/images/generations using selected model
            const selectedImageModel = elements.imageModelSelector.value || "dall-e-3";
            const imageUrl = await generateImageFromOpenAI(apiKey, imagePrompt, selectedImageModel);
            
            // Remove Placeholder
            const placeholder = document.getElementById(placeholderId);
            if(placeholder) placeholder.remove();
            
            // Format the image with Cyberpunk container styling
            // Added an onerror handler so if the source string is broken, it reveals the raw text from the API proxy
            const safeImageUrlForHtml = escapeHTML(imageUrl);
            const imageHtml = `
                <div class="generated-image-container">
                    <img src="${safeImageUrlForHtml}" alt="${escapeHTML(imagePrompt)}" onerror="this.outerHTML='<div style=\\'color:#ffaa00; padding:10px; word-break:break-all; font-family:monospace;\\'>Raw API output (not an image):<br><br>' + '${safeImageUrlForHtml}'.substring(0, 1000) + '</div>'" />
                </div>
            `;
            
            // Render the final bot message with the image HTML
            renderMessageNode(imageHtml, 'bot', botTimestamp, true);
            scrollToBottom();
            
            // Update active memory (so API knows an image was generated, using a descriptive text for the context)
            activeMessages.push({ role: 'user', content: content });
            activeMessages.push({ role: 'assistant', content: `[Generated Image for prompt: ${imagePrompt}]` });
            
            // Persist the HTML visualization to history
            persistMessageToLocal(currentSessionId, { role: 'bot', content: imageHtml, timestamp: botTimestamp });
            
            // Check for background categorization logic
            checkAndCategorize(apiKey, currentSessionId);
            
        } catch (error) {
            console.error("Dall-E Error:", error);
            const placeholder = document.getElementById(placeholderId);
            if(placeholder) {
                // Formatting the error message nicely using our Markdown class rules
                const errorMarkdown = `**Image Generation Failed:**\n\n\`${error.message}\``;
                placeholder.querySelector('.message-bubble').innerHTML = parseMarkdown(errorMarkdown);
                placeholder.querySelector('.status-dot').className = "status-dot status-error";
            }
        } finally {
            isGenerating = false;
            elements.messageInput.focus();
        }

    } else {
        // --- Standard Text Streaming Logic ---
        
        // Add User Message to Active Memory
        activeMessages.push({ role: 'user', content: content });

        // 3. Prepare Bot Message Node with Streaming Cursor
        const placeholderId = 'loading-' + Date.now();
        const botTimestamp = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        
        // Create an empty bot message node with a typing cursor
        renderMessageNode("<span class='typing-cursor'></span>", 'bot', botTimestamp, true, placeholderId);
        scrollToBottom();
        
        const botMessageNode = document.getElementById(placeholderId).querySelector('.message-bubble');

        try {
            // We will accumulate the full text chunk by chunk
            let fullResponseText = "";
            
            // Proceed with normal https://api.openai.com/v1/chat/completions fetch using the selected model via streaming
            await streamMessageFromOpenAI(apiKey, activeMessages, elements.modelSelector.value, (chunk) => {
                fullResponseText += chunk;
                
                // Re-parse the entire accumulated text on each chunk
                // Escape HTML first, then parse markdown to HTML
                const processedHtml = parseMarkdown(escapeHTML(fullResponseText));
                
                // Inject the parsed HTML, and ALWAYS append the blinking cursor while it's still streaming
                botMessageNode.innerHTML = processedHtml + "<span class='typing-cursor'></span>";
                scrollToBottom();
            });
            
            // Stream completed successfully!
            
            // Remove the cursor by re-rendering one final time without the cursor span
            const finalHtml = parseMarkdown(escapeHTML(fullResponseText));
            botMessageNode.innerHTML = finalHtml;
            
            // Update active memory
            activeMessages.push({ role: 'assistant', content: fullResponseText });
            
            // Persist
            persistMessageToLocal(currentSessionId, { role: 'bot', content: fullResponseText, timestamp: botTimestamp });

            // Update Title if it's the first exchange
            const history = JSON.parse(localStorage.getItem(CHAT_HISTORY_STORAGE));
            if (history[currentSessionId].messages.length === 2) { 
                // 2 messages means User + Bot. Let's set title to snippet of user's first message
                history[currentSessionId].title = content.substring(0, 30) + "...";
                localStorage.setItem(CHAT_HISTORY_STORAGE, JSON.stringify(history));
                renderSidebar();
            }

            // Check for background categorization logic
            checkAndCategorize(apiKey, currentSessionId);

        } catch (error) {
            console.error("OpenAI Error:", error);
            // Error handling in UI
            const placeholder = document.getElementById(placeholderId);
            if(placeholder) {
                const errorMarkdown = `**Chat API Failed:**\n\n\`${error.message}\``;
                placeholder.querySelector('.message-bubble').innerHTML = parseMarkdown(errorMarkdown);
                placeholder.querySelector('.status-dot').className = "status-dot status-error";
            }
        } finally {
            isGenerating = false;
            elements.messageInput.focus();
        }
    }
}

/**
 * Helper to check and trigger background categorization
 */
function checkAndCategorize(apiKey, currentSessionId) {
    const history = JSON.parse(localStorage.getItem(CHAT_HISTORY_STORAGE));
    if (!history || !history[currentSessionId]) return;
    
    // --- Background Categorization Trigger ---
    const userMessageCount = history[currentSessionId].messages.filter(m => m.role === 'user').length;
    if (userMessageCount === 3 && history[currentSessionId].category === 'Uncategorized') {
         categorizeChatInBackground(apiKey, currentSessionId);
    }
}

// --- UI Rendering Helpers ---

/**
 * Dynamically constructs and injects a message bubble into the DOM based on styling rules.
 */
function renderMessageNode(content, role, timestamp, isSuccess = true, idOverride = null) {
    const wrapper = document.createElement('div');
    wrapper.className = `message-wrapper ${role}-wrapper`; // user-wrapper or bot-wrapper
    if (idOverride) wrapper.id = idOverride;

    // In a real sophisticated UI, we'd calculate "first-in-group", "middle", etc. 
    // based on previous sibling. Let's do a basic check against the last child for grouping.
    adjustBubbleGrouping(wrapper, role);

    const statusDotClass = isSuccess ? 'status-success' : 'status-error';

    // Requirement: Metadata strictly on the left side of the messages
    
    // Note: Since we might pass in '<span class="typing-cursor"></span>' during the initial render before
    // the stream starts, we need to be careful. The new logic handles the cursor directly in handleUserSubmit,
    // so `content` here to `renderMessageNode` is just the raw text or the initial cursor span.
    
    // If it's the exact literal cursor span string or pulsing span (from initial bot render), don't escape it.
    let processedContent;
    if (content.includes("class='typing-cursor'") || content.includes("class='pulsing-generating'") || content.includes("class=\"generated-image-container\"") || content.includes("class=\"audio-container\"") || content.startsWith("**Summary:**")) {
        // We already generated safe HTML for these internal UI states. Pass through.
        // We also pass through the summary markdown to avoid double escaping if we want. Wait: summary is actually parsed correctly by parseMarkdown(escapeHTML(content)). 
        // But for audio-container, we definitely want to pass it raw.
        if (!content.startsWith("**Summary:**")) {
           processedContent = content;
        } else {
           processedContent = parseMarkdown(escapeHTML(content));
        }
    } else {
        // Escape HTML first to prevent XSS, then parse our specific markdown notation into HTML
        processedContent = parseMarkdown(escapeHTML(content));
    }

    wrapper.innerHTML = `
        <div class="message-metadata">
            <span class="status-dot ${statusDotClass}"></span>
            <span>${timestamp}</span>
        </div>
        <div class="message-bubble ${role}-message">
            ${processedContent}
        </div>
    `;

    elements.chatWindow.appendChild(wrapper);
}

/**
 * Adjusts the CSS classes (first-in-group, etc) for consecutive styling (flush edges)
 */
function adjustBubbleGrouping(newNode, newRole) {
    const window = elements.chatWindow;
    const lastNode = window.lastElementChild;
    // If last node exists and is a message wrapper of the SAME role
    if (lastNode && lastNode.classList.contains(`${newRole}-wrapper`)) {
        // The last node is no longer 'last-in-group', it's either middle or first.
        if (lastNode.classList.contains('last-in-group')) {
             lastNode.classList.remove('last-in-group');
             lastNode.classList.add('middle-in-group');
        } else if (!lastNode.classList.contains('middle-in-group')) {
             // It was standard (meaning solitary), now it becomes first
             lastNode.classList.add('first-in-group');
        }
        
        // This new node is now the last in group
        newNode.classList.add('last-in-group');
    }
}

function persistMessageToLocal(sessionId, msgObj) {
    const history = JSON.parse(localStorage.getItem(CHAT_HISTORY_STORAGE)) || {};
    if (history[sessionId]) {
        history[sessionId].messages.push(msgObj);
        localStorage.setItem(CHAT_HISTORY_STORAGE, JSON.stringify(history));
    }
}

function scrollToBottom() {
    elements.chatWindow.scrollTop = elements.chatWindow.scrollHeight;
}

function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag])
    );
}

/**
 * A basic Vanilla JS Markdown Parser.
 * Handles Code blocks (```), Headers (###, ##, #), Bold (**), Inline code (`), and paragraphs/br.
 * Note: Must be called AFTER escapeHTML to ensure safe HTML injection while converting markdown tags.
 */
function parseMarkdown(text) {
    if (!text) return '';

    let parsedText = text;

    // 1. Handle Code Blocks (```code```)
    // Using simple replace since we already escaped < and >
    parsedText = parsedText.replace(/```([\s\S]*?)```/g, function(match, code) {
        return `<pre><code>${code.trim()}</code></pre>`;
    });

    // 2. Handle Inline Code (`code`)
    parsedText = parsedText.replace(/`([^`]+)`/g, '<code>$1</code>');

    // 3. Handle Headers (### Header)
    parsedText = parsedText.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    parsedText = parsedText.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    parsedText = parsedText.replace(/^# (.*$)/gim, '<h1>$1</h1>');

    // 4. Handle Lists (* item or - item)
    // Very simple regex for unordered lists
    parsedText = parsedText.replace(/^[\*\-] (.*$)/gim, '<li>$1</li>');
    
    // Wrap adjacent native li tags in ul
    parsedText = parsedText.replace(/(<li>.*<\/li>(\n<li>.*<\/li>)*)/gim, '<ul>$1</ul>');

    // 5. Handle Bold (**text**)
    parsedText = parsedText.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

    // 6. Handle Paragraphs & Line Breaks
    // Split by double newline to create paragraphs, single newline for <br>
    
    // Remove multi-breaks
    parsedText = parsedText.replace(/\n{3,}/g, '\n\n');
    
    // Only wrap non-block elements in paragraphs (simplistic rule for this parser)
    const blocks = parsedText.split('\n\n');
    const processedBlocks = blocks.map(block => {
        if (block.startsWith('<pre') || block.startsWith('<h') || block.trim() === '') {
            return block; // Don't wrap blocks
        }
        // Convert single newlines to <br>
        const brBlock = block.replace(/\n/g, '<br/>');
        return `<p>${brBlock}</p>`;
    });

    return processedBlocks.join('');
}

// --- OpenAI API Integrations ---

/**
 * Fetches available models from OpenAI and dynamically populates the dropdown.
 */
async function fetchAvailableModels(apiKey) {
    const url = 'https://api.openai.com/v1/models';
    
    try {
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${apiKey}`
            }
        });

        if (!response.ok) {
            throw new Error('Invalid API Key or permission error.');
        }

        const data = await response.json();
        
        // Categorize models dynamically
        const chatModels = [];
        const imageModels = [];

        // Sort everything by newest first
        const sortedModels = data.data.sort((a, b) => b.created - a.created);

        sortedModels.forEach(model => {
            const id = model.id.toLowerCase();
            
            // Heuristics for Image Generation Models
            if (id.includes('image') || id.includes('dall-e') || id.includes('midjourney') || id.includes('diffusion') || id.includes('davinci')) {
                imageModels.push(model);
            } 
            // Filter out obvious embeddings, audio, or moderation models to keep the text dropdown clean
            // Let everything else (including gpt-*, custom models) fall into Text Chat
            else if (!id.includes('embed') && !id.includes('tts') && !id.includes('whisper') && !id.includes('moderation') && !id.includes('babbage') && !id.includes('ada') && !id.includes('curie') && !id.includes('audio')) {
                chatModels.push(model);
            }
        });

        // 1. Populate Text/Chat Models
        if (chatModels.length > 0) {
            elements.modelSelector.innerHTML = ''; // Clear default hardcoded options
            
            chatModels.forEach(model => {
                const option = document.createElement('option');
                option.value = model.id;
                option.textContent = model.id;
                elements.modelSelector.appendChild(option);
            });
            
            // Try to default to a known good chat model if available
            const defaultModel = chatModels.find(m => m.id === 'gpt-4o-mini' || m.id === 'gpt-3.5-turbo');
            if (defaultModel) elements.modelSelector.value = defaultModel.id;
        }

        // 2. Populate Image Generation Models
        if (imageModels.length > 0) {
            elements.imageModelSelector.innerHTML = ''; // Clear default hardcoded options
            
            imageModels.forEach(model => {
                const option = document.createElement('option');
                option.value = model.id;
                option.textContent = model.id;
                elements.imageModelSelector.appendChild(option);
            });
            
            // Try to default to a known good image model if available
            const defaultImageModel = imageModels.find(m => m.id === 'dall-e-3');
            if (defaultImageModel) elements.imageModelSelector.value = defaultImageModel.id;
        }

    } catch (error) {
        console.error("Model fetch error:", error);
        alert(`Failed to fetch models: ${error.message}`);
        // Keep hardcoded values if fetch fails entirely
    }
}

/**
 * Core function to send chat messages to OpenAI Completions endpoint (Non-Streaming).
 */
async function sendMessageToOpenAI(apiKey, messagesPayload, model) {
    const url = 'https://api.openai.com/v1/chat/completions';
    
    const requestBody = {
        model: model,
        messages: messagesPayload,
        stream: false // Explicitly standard request for summarize/categorize
    };
    
    // Only pass temperature for models that definitely support it (omit for O-series or generic 'mini' testing models)
    if (!model.includes('gpt-5') && !model.startsWith('o1') && !model.startsWith('o3')) {
        requestBody.temperature = 0.7;
    }

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || 'Failed to fetch from OpenAI');
    }

    const data = await response.json();
    return data.choices[0].message.content;
}

/**
 * Streaming function to send chat messages and handle SSE chunks sequentially.
 */
async function streamMessageFromOpenAI(apiKey, messagesPayload, model, onChunk) {
    const url = 'https://api.openai.com/v1/chat/completions';
    
    const requestBody = {
        model: model,
        messages: messagesPayload,
        stream: true // Enable Streaming!
    };
    
    // Only pass temperature if supported by model
    if (!model.includes('gpt-5') && !model.startsWith('o1') && !model.startsWith('o3')) {
        requestBody.temperature = 0.7;
    }

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
        let errorMsg = 'Failed to fetch from OpenAI';
        try {
            const errorData = await response.json();
            if (errorData.error?.message) errorMsg = errorData.error.message;
        } catch(e) {}
        throw new Error(errorMsg);
    }

    // Read stream chunk by chunk
    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let done = false;

    while (!done) {
        const { value, done: readerDone } = await reader.read();
        done = readerDone;
        
        if (value) {
            const chunk = decoder.decode(value, { stream: true });
            
            // Chunks take the form: data: {...}\n\ndata: {...}
            // We need to parse by 'data: ' lines
            const lines = chunk.split('\n');
            for (const line of lines) {
                if (line.trim() === 'data: [DONE]') return; // Stream completed
                if (line.startsWith('data: ')) {
                    const dataStr = line.slice(6); // remove 'data: '
                    try {
                        const parsed = JSON.parse(dataStr);
                        if (parsed.choices && parsed.choices.length > 0) {
                            const delta = parsed.choices[0].delta?.content;
                            if (delta) {
                                onChunk(delta); // Pass the raw text delta back to the UI
                            }
                        }
                    } catch (e) {
                        // Incomplete JSON chunk, typically handled implicitly if buffering but fetch API chunks usually align with SSE boundaries
                        console.warn("Could not parse stream chunk:", dataStr);
                    }
                }
            }
        }
    }
}

/**
 * Direct call to Dall-E 3 for image generation (Cannot stream)
 */
async function generateImageFromOpenAI(apiKey, prompt, model = "dall-e-3") {
    const url = 'https://api.openai.com/v1/images/generations';
    
    // Some dall-e models (like dall-e-2) support different sizes or defaults
    // dall-e-3 defaults to 1024x1024, dall-e-2 also supports 1024x1024
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: model,
            prompt: prompt,
            n: 1,
            size: "1024x1024"
        })
    });

    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || 'Failed to generate image');
    }

    const data = await response.json();
    
    // Attempt to extract the URL or base64 from various possible proxy formats
    if (data.data && data.data.length > 0) {
        if (data.data[0].url) return data.data[0].url;
        if (data.data[0].b64_json) return `data:image/png;base64,${data.data[0].b64_json}`;
    }
    
    // If it's a proxy returning chat completion format
    let rawResult = "";
    if (data.choices && data.choices.length > 0 && data.choices[0].message) {
        rawResult = data.choices[0].message.content; 
    } else if (data.url) {
        rawResult = data.url;
    } else if (typeof data === 'string') {
        rawResult = data;
    } else {
        rawResult = JSON.stringify(data);
    }
    
    // If the API returned a markdown image format, extract just the URL:
    // e.g. ![alt](https://example.com/image.png)
    const markdownMatch = rawResult.match(/!\[.*?\]\s*\(\s*(https?:\/\/[^\s\)]+)\s*\)/i);
    if (markdownMatch && markdownMatch[1]) {
        return markdownMatch[1];
    }
    
    // Fallback: look for ANY http link in the result string
    const httpMatch = rawResult.match(/(https?:\/\/[^\s\)"']+)/i);
    if (httpMatch && httpMatch[1]) {
        return httpMatch[1]; // Returns the first valid URL
    }
    
    // Fallback looking for base64 snippet if it wasn't in b64_json field directly
    const b64Match = rawResult.match(/([A-Za-z0-9+/=]{1000,})/);
    if (b64Match && b64Match[1]) {
        return `data:image/png;base64,${b64Match[1]}`;
    }
    
    return rawResult; // Return raw if no URL format detected, UI will display it via onerror
}

/**
 * Handles the background categorization requirement.
 */
async function categorizeChatInBackground(apiKey, sessionId) {
    console.log("Triggering background classification for session:", sessionId);
    
    // Get current chat transcript (limited to display messages to avoid system prompts)
    const history = JSON.parse(localStorage.getItem(CHAT_HISTORY_STORAGE));
    const session = history[sessionId];
    if (!session) return;

    // Create a mini-prompt for categorization
    const transcript = session.messages.map(m => `${m.role}: ${m.content}`).join('\n');
    const prompt = `
        Analyze the following chat transcript and classify the topic into EXACTLY ONE of these categories: "Technical", "Sporting", or "Entertainment".
        Respond ONLY with the category name. Do not include any punctuation or extra text.
        
        Transcript: 
        ${transcript}
    `;

    try {
        const catResponse = await sendMessageToOpenAI(apiKey, [{role: 'user', content: prompt}], 'gpt-4o-mini');
        let category = catResponse.trim();
        
        // Clean up output just in case
        if (category.includes('Technical')) category = 'Technical';
        else if (category.includes('Sporting')) category = 'Sporting';
        else if (category.includes('Entertainment')) category = 'Entertainment';
        else category = 'General'; // fallback

        console.log("Classified as:", category);
        
        // Update Local Storage
        history[sessionId].category = category;
        localStorage.setItem(CHAT_HISTORY_STORAGE, JSON.stringify(history));
        
        // Re-render sidebar to reflect new category
        renderSidebar();

    } catch (err) {
        console.error("Background classification failed:", err);
    }
}

/**
 * Handles the Summarize button logic
 */
async function handleSummarizeClick() {
    if (isGenerating) return;
    
    const apiKey = sessionStorage.getItem(API_KEY_STORAGE);
    if (!apiKey) return alert("API Key missing.");

    isGenerating = true;
    elements.summarizeBtn.disabled = true;
    elements.summarizeBtn.innerText = "Summarizing...";

    // Ask API to summarize
    const prompt = "Please provide a brief, one-paragraph summary of our entire conversation so far.";
    const tempPayload = [...activeMessages, { role: 'user', content: prompt }];
    
    try {
        const summary = await sendMessageToOpenAI(apiKey, tempPayload, elements.modelSelector.value);
        
        // Render it as a systemic, or bot message on the screen
        const timestamp = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        renderMessageNode(`**Summary:**\n${summary}`, 'bot', timestamp, true);
        scrollToBottom();
        
        // Do we persist it? The requirement says "trigger an API call to summarize". 
        // Persisting it as a bot message makes sense for the user to see later.
        persistMessageToLocal(currentSessionId, { role: 'bot', content: `**Summary:**\n${summary}`, timestamp: timestamp });

    } catch (err) {
        console.error(err);
        alert("Failed to summarize: " + err.message);
    } finally {
        isGenerating = false;
        elements.summarizeBtn.disabled = false;
        elements.summarizeBtn.innerText = "Summarize Chat";
    }
}

/**
 * Handles the "Generate Lecture" feature.
 * Step 1: Submits chat history for script rewrite.
 * Step 2: Submits script to TTS API for audio arraybuffer -> blob.
 */
async function handleGenerateLecture() {
    if (activeMessages.length < 2 || isGenerating) return;

    const apiKey = sessionStorage.getItem(API_KEY_STORAGE);
    if (!apiKey) return alert("Please save your API key first.");

    isGenerating = true;

    // Show pulsing loading state
    const placeholderId = 'loading-' + Date.now();
    const botTimestamp = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    renderMessageNode("<span class='pulsing-generating'>Compiling Lecture...</span>", 'bot', botTimestamp, true, placeholderId);
    scrollToBottom();

    try {
        // Step 1: The Rewrite
        const scriptPrompt = [
            ...activeMessages, 
            { role: 'user', content: 'Read this entire chat history and rewrite it into a seamless, engaging educational lecture or storytelling script. Output only the script text. Do not include markdown formatting like asterisks, bold tags, or hashtags as this will be read literally by a Text-to-Speech synthesizer.' }
        ];

        // Use selected text model (or fallback if empty)
        const selectedModel = elements.modelSelector.value || 'gpt-4o-mini';
        
        // Use the existing non-streaming function
        const scriptText = await sendMessageToOpenAI(apiKey, scriptPrompt, selectedModel);
        
        if (!scriptText || scriptText.trim() === '') {
            throw new Error("The model failed to generate a lecture script.");
        }

        // Step 2: Text-to-Speech
        const ttsUrl = 'https://api.openai.com/v1/audio/speech';
        
        // Randomize standard voices if desired, but default to alloy per requirements
        const voices = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'];
        const randomVoice = voices[Math.floor(Math.random() * voices.length)];

        const ttsResponse = await fetch(ttsUrl, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: 'tts-1',
                input: scriptText,
                voice: 'alloy' // Or use randomVoice
            })
        });

        if (!ttsResponse.ok) {
            const errBody = await ttsResponse.text();
            // Handle cases where the mock API might omit properties or throw generic errors
            let errMessage = "Unknown error";
            try {
                const parsed = JSON.parse(errBody);
                errMessage = parsed.error?.message || JSON.stringify(parsed);
            } catch(e) {
                errMessage = errBody;
            }
            throw new Error(`TTS API failed: ${errMessage}`);
        }

        // Fetch Binary Audio Blob
        const audioBlob = await ttsResponse.blob();
        const audioUrl = URL.createObjectURL(audioBlob);

        // Remove Placeholder
        const placeholder = document.getElementById(placeholderId);
        if(placeholder) placeholder.remove();

        // Cyberpunk Mac-inspired Audio HTML
        const audioHtml = `
            <div class="audio-container">
                <div class="audio-title">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg> 
                    Audio Lecture Generated
                </div>
                <!-- Standard HTML5 player, CSS inverted to match dark mode -->
                <audio controls src="${audioUrl}" class="cyberpunk-audio"></audio>
            </div>
        `;

        renderMessageNode(audioHtml, 'bot', botTimestamp, true);
        scrollToBottom();

        // Update active memory
        activeMessages.push({ role: 'assistant', content: `[Generated Audio Lecture]` });
        
        // Persist placeholder since blobs cannot persist easily across sessions via localStorage
        const persistHtml = `
            <div class="audio-container">
                <div class="audio-title">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>
                    Audio Lecture (Session Expired)
                </div>
                <div style="font-size:0.8rem; color:var(--text-secondary); margin-top:4px;">Audio files are generated locally per session. Please generate a new lecture to listen again.</div>
            </div>
        `;
        persistMessageToLocal(currentSessionId, { role: 'bot', content: persistHtml, timestamp: botTimestamp });

    } catch (error) {
        console.error("Lecture Generation Error:", error);
        const placeholder = document.getElementById(placeholderId);
        if(placeholder) {
            const errorMarkdown = `**Lecture Compilation Failed:**\n\n\`${error.message}\``;
            placeholder.querySelector('.message-bubble').innerHTML = parseMarkdown(errorMarkdown);
            placeholder.querySelector('.status-dot').className = "status-dot status-error";
        }
    } finally {
        isGenerating = false;
    }
}


// --- Execute ---
initApp();

document.addEventListener('DOMContentLoaded', () => {
    const topicInput = document.getElementById('topicInput');
    const submitBtn = document.getElementById('submitBtn');
    const inputWrapper = document.querySelector('.input-wrapper');
    const heroSection = document.getElementById('heroSection');
    const resultsSection = document.getElementById('resultsSection');
    const mainContent = document.getElementById('mainContent');
    const suggestionChips = document.querySelectorAll('.suggestion-chip');

    const userQueryDisplay = document.getElementById('userQueryDisplay');
    const loadingIndicator = document.getElementById('loadingIndicator');
    const explanationText = document.getElementById('explanationText');
    const logoWrapper = document.querySelector('.logo');
    const apiKeyInput = document.getElementById('apiKeyInput');

    if (apiKeyInput) {
        // Load API Key from cache
        const savedKey = localStorage.getItem('eli5_groq_key');
        if (savedKey) apiKeyInput.value = savedKey;

        // Save API Key to cache on input
        apiKeyInput.addEventListener('input', (e) => {
            const val = e.target.value.trim();
            if (val) {
                localStorage.setItem('eli5_groq_key', val);
            } else {
                localStorage.removeItem('eli5_groq_key');
            }
        });
    }

    // Focus input on initial load
    topicInput.focus();

    // UI states: 'hero', 'results'
    let currentState = 'hero';

    // Logo click returns home
    logoWrapper.addEventListener('click', () => {
        if (currentState !== 'hero') {
            resetToHome();
        }
    });

    // Listen for typing to active submit button
    topicInput.addEventListener('input', (e) => {
        if (e.target.value.trim().length > 0) {
            inputWrapper.classList.add('typing');
        } else {
            inputWrapper.classList.remove('typing');
        }
    });

    // Suggestion chips populated input and submit
    suggestionChips.forEach(chip => {
        chip.addEventListener('click', () => {
            // Remove the icon HTML and just get the text
            const textContent = chip.innerText.trim();
            topicInput.value = textContent;
            inputWrapper.classList.add('typing');
            triggerSubmit(textContent);
        });
    });

    // Enter key support
    topicInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const query = topicInput.value.trim();
            if (query) {
                triggerSubmit(query);
            }
        }
    });

    // Submit button click
    submitBtn.addEventListener('click', () => {
        const query = topicInput.value.trim();
        if (query) {
            triggerSubmit(query);
        }
    });

    function resetToHome() {
        currentState = 'hero';
        resultsSection.classList.add('hidden');
        heroSection.classList.remove('hidden');
        heroSection.classList.remove('fade-out');
        topicInput.value = '';
        inputWrapper.classList.remove('typing');
        topicInput.focus();
    }

    function triggerSubmit(query) {
        currentState = 'results';

        // Mobile UX: unfocus to drop keyboard
        topicInput.blur();
        topicInput.value = '';
        inputWrapper.classList.remove('typing');

        // Hide Hero
        heroSection.classList.add('fade-out');

        // Update user query bubble
        userQueryDisplay.textContent = query;

        // Delay to allow fade out animation
        setTimeout(() => {
            heroSection.classList.add('hidden');
            resultsSection.classList.remove('hidden');

            // Setup loading state
            loadingIndicator.classList.remove('hidden');
            explanationText.classList.add('hidden');
            explanationText.innerHTML = '';

            // Auto scroll to bottom
            scrollToBottom();

            // Simulate AI fetch
            fetchAIExplanation(query);

        }, 400);
    }

    function scrollToBottom() {
        mainContent.scrollTo({
            top: mainContent.scrollHeight,
            behavior: 'smooth'
        });
    }

    // Fetch explanation from Groq API
    async function fetchAIExplanation(query) {
        const API_KEY = apiKeyInput ? apiKeyInput.value.trim() : '';

        if (!API_KEY) {
            loadingIndicator.classList.add('hidden');
            explanationText.classList.remove('hidden');
            explanationText.innerHTML = `
                <div class="takeaway" style="border-color: #ff6b00; background: rgba(255, 107, 0, 0.05);">
                    <i class="ph-fill ph-key" style="color: #ff6b00;"></i>
                    <div>
                        <strong style="color: #18181b;">Missing API Key!</strong>
                        <p style="margin-top: 5px; color: #52525b;">Please enter your Groq API key in the top right corner before asking a question.</p>
                    </div>
                </div>`;
            scrollToBottom();
            return;
        }

        try {
            // AbortController to handle timeouts
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 20000);

            // Groq uses standard OpenAI chat completions endpoint format
            const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${API_KEY}`
                },
                body: JSON.stringify({
                    model: "llama-3.3-70b-versatile", // Latest Llama 3.3 model on Groq
                    messages: [
                        {
                            role: "system",
                            content: "You are an expert teacher. Explain concepts to a 5-year-old child using simple language and relatable analogies. Format the response beautifully using ONLY safe HTML tags like <p>, <strong>, and occasionally a <div class='analogy-box'> or <div class='takeaway'> structure if it makes sense. Do not use markdown backticks or <html> tags in the output. Keep it concise."
                        },
                        {
                            role: "user",
                            content: `Explain the concept of: "${query}"`
                        }
                    ]
                }),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                const errData = await response.json().catch(()=>({}));
                console.error("API Error details:", errData);
                throw new Error(errData.error?.message || `HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            
            // Check for valid response
            if (!data.choices || !data.choices[0] || !data.choices[0].message) {
                throw new Error("AI returned an empty or invalid response.");
            }

            // Extract the text from the Groq response
            let aiText = data.choices[0].message.content;
            
            // Clean up any markdown code block wrappers
            aiText = aiText.replace(/^```(html)?\n/, '').replace(/\n```$/, '');

            // Hide loading indicator
            loadingIndicator.classList.add('hidden');
            explanationText.classList.remove('hidden');
            
            // Render with smooth fade in
            explanationText.innerHTML = aiText;
            
            // Add animation class to children elements
            Array.from(explanationText.children).forEach((child, index) => {
                child.style.opacity = '0';
                child.style.transform = 'translateY(10px)';
                child.style.transition = `opacity 0.6s ease ${index * 0.15}s, transform 0.6s ease ${index * 0.15}s`;
                
                // Trigger reflow
                setTimeout(() => {
                    child.style.opacity = '1';
                    child.style.transform = 'translateY(0)';
                    scrollToBottom();
                }, 50);
            });

        } catch (error) {
            console.error("Error fetching from Groq:", error);
            loadingIndicator.classList.add('hidden');
            explanationText.classList.remove('hidden');
            
            let errorMsg = "Something went wrong!";
            if (error.name === 'AbortError') {
                errorMsg = "The request took too long. Please check your internet connection and verify your API Key.";
            } else {
                errorMsg = `API Error: ${error.message}`;
            }
            
            explanationText.innerHTML = `
                <div class="takeaway" style="border-color: #ff6b00; background: rgba(255, 107, 0, 0.05);">
                    <i class="ph-fill ph-warning-circle" style="color: #ff6b00;"></i>
                    <div>
                        <strong style="color: #18181b;">Wait a second!</strong>
                        <p style="margin-top: 5px; color: #52525b;">${errorMsg}</p>
                    </div>
                </div>`;
            scrollToBottom();
        }
    }

    function escapeHtml(unsafe) {
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
});

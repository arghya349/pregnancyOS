const API_URL = 'http://127.0.0.1:8002/api/v1';

// Check if already logged in
if (localStorage.getItem('access_token')) {
    window.location.href = 'index.html';
}

function switchTab(tab) {
    // Update tabs
    document.getElementById('tab-login').classList.remove('active');
    document.getElementById('tab-register').classList.remove('active');
    document.getElementById(`tab-${tab}`).classList.add('active');

    // Update forms
    document.getElementById('login-form').style.display = tab === 'login' ? 'block' : 'none';
    document.getElementById('register-form').style.display = tab === 'register' ? 'block' : 'none';

    // Clear errors
    hideError();
}

function showError(msg) {
    const errorEl = document.getElementById('error-msg');
    errorEl.textContent = msg;
    errorEl.style.display = 'block';
    
    // Animation reset trick
    errorEl.style.animation = 'none';
    errorEl.offsetHeight; /* trigger reflow */
    errorEl.style.animation = null; 
}

function hideError() {
    document.getElementById('error-msg').style.display = 'none';
}

function setLoading(btnId, isLoading) {
    const btn = document.getElementById(btnId);
    if (isLoading) {
        btn.classList.add('loading');
        btn.disabled = true;
    } else {
        btn.classList.remove('loading');
        btn.disabled = false;
    }
}

async function handleAuth(event, type) {
    event.preventDefault();
    hideError();
    
    const isLogin = type === 'login';
    const btnId = isLogin ? 'login-btn' : 'reg-btn';
    
    const username = document.getElementById(isLogin ? 'login-username' : 'reg-username').value;
    const password = document.getElementById(isLogin ? 'login-password' : 'reg-password').value;

    setLoading(btnId, true);

    try {
        let response;
        if (isLogin) {
            // Login requires Form Data (OAuth2)
            const formData = new URLSearchParams();
            formData.append('username', username);
            formData.append('password', password);
            
            response = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: formData
            });
        } else {
            // Register requires JSON
            response = await fetch(`${API_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || 'Authentication failed');
        }

        if (isLogin) {
            // Save token and redirect
            localStorage.setItem('access_token', data.access_token);
            window.location.href = 'index.html';
        } else {
            // Auto login after registration
            switchTab('login');
            document.getElementById('login-username').value = username;
            document.getElementById('login-password').value = password;
            // Trigger login
            handleAuth(new Event('submit', { cancelable: true }), 'login');
        }

    } catch (error) {
        showError(error.message);
        setLoading(btnId, false);
    }
}

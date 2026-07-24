(function() {
    // 1. Check Auth State
    const token = localStorage.getItem('access_token');
    if (!token && !window.location.pathname.endsWith('login.html')) {
        window.location.href = 'login.html';
        return;
    }

    // 2. Intercept Fetch Calls to Backend
    const originalFetch = window.fetch;
    window.fetch = async function() {
        let resource = arguments[0];
        let config = arguments[1] || {};
        
        // Only intercept requests going to the FastAPI backend (port 8002)
        if (typeof resource === 'string' && (resource.includes('8002') || resource.includes('/api/v1/'))) {
            // If headers is a Headers object, we need to append. If it's a plain object, we assign.
            if (config.headers instanceof Headers) {
                if (!config.headers.has('Authorization')) {
                    config.headers.append('Authorization', 'Bearer ' + localStorage.getItem('access_token'));
                }
            } else {
                config.headers = config.headers || {};
                config.headers['Authorization'] = 'Bearer ' + localStorage.getItem('access_token');
            }
        }
        
        try {
            // Safely call original fetch with exactly resource and config
            const response = await originalFetch.call(this, resource, config);
            // Handle expired/invalid token globally
            if (response.status === 401 && !resource.includes('/auth/login') && !resource.includes('/auth/register')) {
                localStorage.removeItem('access_token');
                window.location.href = 'login.html';
            }
            return response;
        } catch (e) {
            throw e;
        }
    };
})();

// Helper function for logout button (can be called from anywhere)
window.logout = function() {
    localStorage.removeItem('access_token');
    window.location.href = 'login.html';
};

// Global Navbar Authentication Handler
// This script manages user authentication state across all pages using local storage.

function getStoredUser() {
    try {
        return JSON.parse(localStorage.getItem('user')) || null;
    } catch {
        return null;
    }
}

function updateNavbarAuth(user) {
    const userDisplayName = document.getElementById('userDisplayName');
    const loginAnother = document.querySelector('.login-another');

    if (userDisplayName) {
        userDisplayName.textContent = user?.displayName || user?.email?.split('@')[0] || 'Guest';
        userDisplayName.style.display = 'inline-block';
    }

    if (loginAnother) {
        loginAnother.href = '/auth.html';
        if (user) {
            loginAnother.innerHTML = '<i class="bi bi-person-plus me-2"></i>Login with Another Account';
        } else {
            loginAnother.innerHTML = '<i class="bi bi-person-plus me-2"></i>Login or Create Account';
        }
    }
}

window.updateAuthUI = function() {
    updateNavbarAuth(getStoredUser());
};

window.handleSignOut = function(event) {
    if (event && event.preventDefault) {
        event.preventDefault();
    }

    localStorage.removeItem('user');
    localStorage.removeItem('authRedirect');
    localStorage.removeItem('cart');
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('userName');

    window.location.href = '/auth.html';
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', window.updateAuthUI);
} else {
    window.updateAuthUI();
}

window.addEventListener('storage', (event) => {
    if (event.key === 'user') {
        window.updateAuthUI();
    }
});

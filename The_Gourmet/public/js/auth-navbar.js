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
    const accountSection = document.getElementById('accountSection');
    const dropdownMenu = accountSection?.querySelector('.dropdown-menu');
    let profileNavItem = document.getElementById('profileNavItem');
    const existingProfileLink = dropdownMenu?.querySelector('a.dropdown-item[href="/profile.html"]');

    if (userDisplayName) {
        userDisplayName.textContent = user?.displayName || user?.email?.split('@')[0] || 'Guest';
        userDisplayName.style.display = 'inline-block';
    }

    if (dropdownMenu) {
        if (user) {
            if (!profileNavItem && existingProfileLink) {
                profileNavItem = existingProfileLink.closest('li') || existingProfileLink.parentElement;
                if (profileNavItem) {
                    profileNavItem.id = 'profileNavItem';
                }
            }

            if (!profileNavItem) {
                profileNavItem = document.createElement('li');
                profileNavItem.id = 'profileNavItem';
                profileNavItem.innerHTML = `
                    <a class="dropdown-item" href="/profile.html">
                        <i class="bi bi-person-circle me-2"></i>
                        My Profile
                    </a>
                `;
                const firstDivider = dropdownMenu.querySelector('.dropdown-divider');
                dropdownMenu.insertBefore(profileNavItem, firstDivider || dropdownMenu.firstChild);
            }
        } else {
            if (profileNavItem) {
                profileNavItem.remove();
            }
            if (existingProfileLink) {
                existingProfileLink.closest('li')?.remove();
            }
        }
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

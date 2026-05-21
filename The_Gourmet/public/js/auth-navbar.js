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

    const footerMyAccount = document.getElementById('footerMyAccount');
    if (footerMyAccount) {
        footerMyAccount.href = user ? '/profile.html' : '/auth.html';
    }
}

window.updateAuthUI = function () {
    updateNavbarAuth(getStoredUser());
};

window.handleSignOut = function (event) {
    if (event && event.preventDefault) {
        event.preventDefault();
    }

    localStorage.removeItem('user');
    localStorage.removeItem('authRedirect');
    localStorage.removeItem('cart');
    localStorage.removeItem('checkoutData'); // Prevent user info from leaking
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

// Global Search functionality for all pages
document.addEventListener('DOMContentLoaded', () => {
    // Check if we are on a page that doesn't have the search overlay (non-index page)
    if (!document.getElementById('searchOverlay')) {
        const overlayHTML = `
            <div class="search-overlay" id="searchOverlay">
                <div class="search-container">
                    <div class="search-box">
                        <input type="text" id="searchInput" class="search-input" placeholder="Search for sweets..." autocomplete="off">
                        <button class="search-close-btn" onclick="window.toggleSearch(event)">
                            <i class="bi bi-x-lg"></i>
                        </button>
                    </div>
                    <div class="search-results" id="searchResults"></div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', overlayHTML);
        
        let globalSweets = [];
        
        window.toggleSearch = async function(event) {
            if (event) event.preventDefault();
            const searchOverlay = document.getElementById('searchOverlay');
            const searchInput = document.getElementById('searchInput');
            
            if (searchOverlay.classList.contains('active')) {
                searchOverlay.classList.remove('active');
                searchInput.value = '';
                document.getElementById('searchResults').innerHTML = '';
            } else {
                searchOverlay.classList.add('active');
                searchInput.focus();
                
                if (globalSweets.length === 0) {
                    try {
                        const response = await fetch('/api/sweets');
                        const data = await response.json();
                        globalSweets = data.success ? data.data : data;
                    } catch (error) {
                        console.error('Error fetching sweets for search:', error);
                    }
                }
            }
        };

        window.searchSweets = function(query) {
            const resultsContainer = document.getElementById('searchResults');
            if (!query.trim()) {
                resultsContainer.innerHTML = '';
                return;
            }
            const searchTerm = query.toLowerCase();
            const results = globalSweets.filter(sweet =>
                (sweet.name && sweet.name.toLowerCase().includes(searchTerm)) ||
                (sweet.category && sweet.category.toLowerCase().includes(searchTerm)) ||
                (sweet.description && sweet.description.toLowerCase().includes(searchTerm))
            );
            window.displaySearchResults(results);
        };

        window.displaySearchResults = function(results) {
            const resultsContainer = document.getElementById('searchResults');
            if (results.length === 0) {
                resultsContainer.innerHTML = `
                    <div class="search-no-results">
                        <i class="bi bi-search"></i>
                        <p>No sweets found matching your search.</p>
                    </div>
                `;
                return;
            }
            resultsContainer.innerHTML = results.map(sweet => `
                <a href="#" class="search-result-item" onclick="window.selectSearchResult('${sweet._id}', event)">
                    <img src="${sweet.image}" alt="${sweet.name}" class="search-result-image">
                    <div class="search-result-info">
                        <div class="search-result-name">${sweet.name}</div>
                        <div class="search-result-category">${sweet.category}</div>
                    </div>
                    <div class="search-result-price">₹${sweet.price}</div>
                </a>
            `).join('');
        };

        window.selectSearchResult = function(sweetId, event) {
            if (event) event.preventDefault();
            window.location.href = `/?highlightProduct=${sweetId}#products`;
        };

        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                window.searchSweets(e.target.value);
            });
        }
    } else {
        // We are on index.html, check if we need to highlight a product that was searched from another page
        const urlParams = new URLSearchParams(window.location.search);
        const highlightId = urlParams.get('highlightProduct');
        if (highlightId) {
            // Clean up URL
            window.history.replaceState({}, document.title, window.location.pathname + '#products');
            
            // Highlight it once products are loaded
            const highlightInterval = setInterval(() => {
                const productCard = document.querySelector(`[data-sweet-id="${highlightId}"]`);
                if (productCard) {
                    clearInterval(highlightInterval);
                    productCard.classList.add('highlight-product');
                    // Scroll to it
                    productCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    setTimeout(() => productCard.classList.remove('highlight-product'), 2000);
                }
            }, 500);
            
            // Give up after 10 seconds
            setTimeout(() => clearInterval(highlightInterval), 10000);
        }
    }
});

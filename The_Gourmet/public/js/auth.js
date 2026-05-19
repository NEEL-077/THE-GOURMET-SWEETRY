function getErrorMessage(error) {
    if (!error) {
        return 'An error occurred. Please try again.';
    }

    if (typeof error === 'string') {
        return error;
    }

    const errorMessage = error.message || error.error || '';
    return errorMessage || 'An error occurred. Please try again.';
}

function showSuccess(message) {
    if (typeof Toastify === 'undefined') {
        console.log('Success:', message);
        return;
    }

    Toastify({
        text: message,
        duration: 3000,
        gravity: 'top',
        position: 'right',
        style: {
            background: 'linear-gradient(to right, #00b09b, #96c93d)'
        }
    }).showToast();
}

function showError(message) {
    if (typeof Toastify === 'undefined') {
        console.error(message);
        alert(message);
        return;
    }

    Toastify({
        text: message,
        duration: 4000,
        gravity: 'top',
        position: 'right',
        style: {
            background: 'linear-gradient(to right, #ff5f6d, #ffc371)'
        }
    }).showToast();
}

function saveUserToLocalStorage(user) {
    localStorage.setItem('user', JSON.stringify(user));
}

function getRedirectUrl() {
    const redirectUrl = localStorage.getItem('authRedirect');
    localStorage.removeItem('authRedirect');
    return redirectUrl ? `/${redirectUrl}.html` : '/';
}

// ==================== FORM NAVIGATION ====================

window.toggleForms = () => {
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    const forgotForm = document.getElementById('forgotPasswordForm');
    const resetForm = document.getElementById('resetPasswordForm');
    const headerTitle = document.querySelector('.auth-header h2');
    const headerText = document.getElementById('authHeaderText');

    // Hide forgot/reset forms
    forgotForm.style.display = 'none';
    resetForm.style.display = 'none';

    // Toggle between login and signup
    if (loginForm.style.display === 'none' || loginForm.style.display === '') {
        loginForm.style.display = 'block';
        signupForm.style.display = 'none';
        headerTitle.textContent = 'Welcome Back!';
        headerText.textContent = 'Please login to continue';
    } else {
        loginForm.style.display = 'none';
        signupForm.style.display = 'block';
        headerTitle.textContent = 'Create Your Gourmet Account';
        headerText.textContent = 'Get started with a free account';
    }
};

window.showForgotPassword = () => {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('forgotPasswordForm').style.display = 'block';
    document.getElementById('signupForm').style.display = 'none';
    document.getElementById('resetPasswordForm').style.display = 'none';
    document.querySelector('.auth-header h2').textContent = 'Reset Your Password';
    document.getElementById('authHeaderText').textContent = 'We will send you a password reset link';
};

window.showLoginForm = () => {
    document.getElementById('loginForm').style.display = 'block';
    document.getElementById('forgotPasswordForm').style.display = 'none';
    document.getElementById('signupForm').style.display = 'none';
    document.getElementById('resetPasswordForm').style.display = 'none';
    document.querySelector('.auth-header h2').textContent = 'Welcome Back!';
    document.getElementById('authHeaderText').textContent = 'Please login to continue';
};

window.showResetPasswordForm = (email, token) => {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('signupForm').style.display = 'none';
    document.getElementById('forgotPasswordForm').style.display = 'none';
    document.getElementById('resetPasswordForm').style.display = 'block';

    document.getElementById('resetToken').value = token || '';
    document.getElementById('resetEmailHidden').value = email || '';

    document.querySelector('.auth-header h2').textContent = 'Reset Your Password';
    document.getElementById('authHeaderText').textContent = 'Enter a new password to secure your account';
};

// ==================== AUTH HANDLERS ====================

window.handleLogin = async (e) => {
    e.preventDefault();
    const button = e.target;
    const originalText = button.innerHTML;
    button.disabled = true;
    button.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Signing in...';

    try {
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;

        if (!email || !password) {
            throw new Error('Please enter both email and password.');
        }

        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.error || 'Login failed.');
        }

        saveUserToLocalStorage(result.data);
        showSuccess('Welcome back! 🎉');

        setTimeout(() => {
            window.location.href = getRedirectUrl();
        }, 1500);
    } catch (error) {
        console.error('Login error:', error);
        showError(getErrorMessage(error));
        button.disabled = false;
        button.innerHTML = originalText;
    }
};

window.handleSignup = async (e) => {
    e.preventDefault();
    const button = e.target;
    const originalText = button.innerHTML;
    button.disabled = true;
    button.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Creating account...';

    try {
        const email = document.getElementById('signupEmail').value.trim();
        const password = document.getElementById('signupPassword').value;
        const name = document.getElementById('signupName').value.trim();

        if (!email || !password || !name) {
            throw new Error('All fields are required.');
        }

        if (password.length < 6) {
            throw new Error('Password must be at least 6 characters.');
        }

        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name, email, password })
        });

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.error || 'Signup failed.');
        }

        showSuccess('Account created successfully! ✨ Please login to continue');
        setTimeout(() => {
            window.showLoginForm();
            document.getElementById('loginEmail').value = email;
            document.getElementById('loginPassword').focus();
        }, 2000);
    } catch (error) {
        console.error('Signup error:', error);
        showError(getErrorMessage(error));
    } finally {
        button.disabled = false;
        button.innerHTML = originalText;
    }
};

window.handlePasswordReset = async (e) => {
    e.preventDefault();
    const button = e.target;
    const originalText = button.innerHTML;
    button.disabled = true;
    button.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Sending...';

    try {
        const email = document.getElementById('resetEmail').value.trim();

        if (!email) {
            throw new Error('Please enter your email address.');
        }

        const response = await fetch('/api/auth/request-password-reset', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email })
        });

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.error || 'Unable to send reset email.');
        }

        showSuccess('Password reset link sent! Please check your email.');
        setTimeout(() => {
            window.showLoginForm();
            document.getElementById('resetEmail').value = '';
        }, 3000);
    } catch (error) {
        console.error('Password reset error:', error);
        showError(getErrorMessage(error));
    } finally {
        button.disabled = false;
        button.innerHTML = originalText;
    }
};

window.handleResetPassword = async (e) => {
    e.preventDefault();
    const button = e.target;
    const originalText = button.innerHTML;
    button.disabled = true;
    button.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Resetting...';

    try {
        const password = document.getElementById('newPassword').value;
        const token = document.getElementById('resetToken').value;
        const email = document.getElementById('resetEmailHidden').value;

        if (!password || password.length < 6) {
            throw new Error('Password must be at least 6 characters.');
        }

        const response = await fetch('/api/auth/reset-password', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, token, password })
        });

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.error || 'Password reset failed.');
        }

        showSuccess('Your password has been reset. Please login with your new password.');
        setTimeout(() => {
            window.showLoginForm();
            document.getElementById('newPassword').value = '';
            document.getElementById('resetToken').value = '';
            document.getElementById('resetEmailHidden').value = '';
            history.replaceState({}, document.title, '/auth.html');
        }, 2000);
    } catch (error) {
        console.error('Reset password error:', error);
        showError(getErrorMessage(error));
    } finally {
        button.disabled = false;
        button.innerHTML = originalText;
    }
};

window.handleSignOut = (e) => {
    if (e && e.preventDefault) {
        e.preventDefault();
    }

    localStorage.removeItem('user');
    localStorage.removeItem('authRedirect');
    localStorage.removeItem('cart');

    showSuccess('Successfully signed out!');

    setTimeout(() => {
        window.location.href = '/auth.html?logout=true';
    }, 1500);
};

// ==================== EVENT LISTENERS ====================

window.addEventListener('storage', (e) => {
    if (e.key === 'user') {
        if (!e.newValue) {
            const loginButton = document.getElementById('loginButton');
            const userDropdown = document.getElementById('userDropdown');
            
            if (loginButton && userDropdown) {
                loginButton.classList.remove('d-none');
                userDropdown.classList.add('d-none');
                loginButton.innerHTML = `
                    <i class="bi bi-person-circle"></i>
                    <span>Login</span>
                `;
                loginButton.href = '/auth.html';
            }
        }
    }
});

console.log('Auth module loaded successfully');

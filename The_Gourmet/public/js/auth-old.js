import { auth, db } from './firebase-config.js';
import { 
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    GoogleAuthProvider,
    OAuthProvider,
    signInWithPopup,
    sendPasswordResetEmail,
    fetchSignInMethodsForEmail
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import { doc, setDoc } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

// Add Toastify CSS to head
document.head.insertAdjacentHTML('beforeend', `
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/toastify-js/src/toastify.min.css">
    <script src="https://cdn.jsdelivr.net/npm/toastify-js"></script>
`);

// Save user data to Firestore
async function saveUserData(user, additionalData = {}) {
    try {
        await setDoc(doc(db, "users", user.uid), {
            email: user.email,
            displayName: user.displayName || additionalData.displayName,
            createdAt: new Date().toISOString(),
            ...additionalData
        });
    } catch (error) {
        console.error("Error saving user data:", error);
        // Don't throw - continue even if Firestore save fails
    }
}

// Enhanced error messages
function getErrorMessage(error) {
    const errorCode = error.code;
    const errorMessage = error.message;
    
    switch (errorCode) {
        case 'auth/email-already-in-use':
            return 'This email is already registered. Please login instead.';
        case 'auth/wrong-password':
            return 'Incorrect password. Please try again.';
        case 'auth/user-not-found':
            return 'No account found with this email. Please sign up.';
        case 'auth/invalid-email':
            return 'Please enter a valid email address.';
        case 'auth/weak-password':
            return 'Password should be at least 6 characters.';
        case 'auth/missing-email':
            return 'Please enter your email address.';
        case 'auth/invalid-action-code':
            return 'Invalid or expired reset link. Please try again.';
        case 'auth/popup-closed-by-user':
            return 'Sign-in popup was closed. Please try again.';
        case 'auth/popup-blocked':
            return 'Please allow popups for this site to sign in with Google/Apple.';
        case 'auth/operation-not-allowed':
            return 'This sign-in method is not enabled. Please try a different method.';
        case 'auth/network-request-failed':
            return 'Network error. Please check your connection and try again.';
        default:
            return errorMessage || 'An error occurred. Please try again.';
    }
}

// Animated notifications
function showSuccess(message) {
    Toastify({
        text: message,
        duration: 3000,
        gravity: "top",
        position: "right",
        style: {
            background: "linear-gradient(to right, #00b09b, #96c93d)",
        },
        onClick: function(){} // Callback after click
    }).showToast();
}

function showError(message) {
    Toastify({
        text: message,
        duration: 4000,
        gravity: "top",
        position: "right",
        style: {
            background: "linear-gradient(to right, #ff5f6d, #ffc371)",
        },
        onClick: function(){} // Callback after click
    }).showToast();
}

// Toggle between login and signup forms with animation
window.toggleForms = () => {
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    const forgotForm = document.getElementById('forgotPasswordForm');
    const headerText = document.getElementById('authHeaderText');
    const headerTitle = document.querySelector('.auth-header h2');

    if (loginForm.style.display === 'none') {
        // Switching to login
        signupForm.classList.add('animate__fadeOutLeft');
        forgotForm.style.display = 'none';
        setTimeout(() => {
            signupForm.style.display = 'none';
            signupForm.classList.remove('animate__fadeOutLeft');
            loginForm.style.display = 'block';
            loginForm.classList.add('animate__fadeInRight');
            headerTitle.textContent = 'Welcome Back!';
            headerText.textContent = 'Please login to continue';
        }, 300);
    } else {
        // Switching to signup
        loginForm.classList.add('animate__fadeOutRight');
        forgotForm.style.display = 'none';
        setTimeout(() => {
            loginForm.style.display = 'none';
            loginForm.classList.remove('animate__fadeOutRight');
            signupForm.style.display = 'block';
            signupForm.classList.add('animate__fadeInLeft');
            headerTitle.textContent = 'Create Your Gourmet Account';
            headerText.textContent = 'Get started with a free account';
        }, 300);
    }
};

// Show forgot password form
window.showForgotPassword = () => {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('forgotPasswordForm').style.display = 'block';
    document.getElementById('signupForm').style.display = 'none';
    document.querySelector('.auth-header h2').textContent = 'Reset Your Password';
    document.getElementById('authHeaderText').textContent = 'We will send you a password reset link';
};

// Show login form
window.showLoginForm = () => {
    document.getElementById('loginForm').style.display = 'block';
    document.getElementById('forgotPasswordForm').style.display = 'none';
    document.getElementById('signupForm').style.display = 'none';
    document.querySelector('.auth-header h2').textContent = 'Welcome Back!';
    document.getElementById('authHeaderText').textContent = 'Please login to continue';
};

// Handle login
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

        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const userData = {
            uid: userCredential.user.uid,
            email: userCredential.user.email,
            displayName: userCredential.user.displayName || email.split('@')[0]
        };
        
        localStorage.setItem('user', JSON.stringify(userData));
        showSuccess('Welcome back! 🎉');
        
        // Check for redirect parameter
        const params = new URLSearchParams(window.location.search);
        const redirect = params.get('redirect');
        
        setTimeout(() => {
            if (redirect === 'checkout') {
                window.location.href = '/?showCart=true';
            } else {
                window.location.href = '/';
            }
        }, 1500);
    } catch (error) {
        console.error('Login error:', error);
        showError(getErrorMessage(error));
        button.disabled = false;
        button.innerHTML = originalText;
    }
};

// Handle signup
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

        // Validate inputs
        if (!email || !password || !name) {
            throw new Error('All fields are required.');
        }

        if (password.length < 6) {
            throw new Error('Password must be at least 6 characters.');
        }

        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await saveUserData(userCredential.user, { displayName: name });

        showSuccess('Account created successfully! ✨ Please login to continue');
        
        // Automatically switch to login form after successful signup
        setTimeout(() => {
            toggleForms();
            // Pre-fill email in login form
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

// Google Sign In
window.signInWithGoogle = async () => {
    try {
        const button = document.getElementById('googleBtn');
        button.disabled = true;
        button.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Google';
        
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({
            prompt: 'select_account'
        });
        
        const result = await signInWithPopup(auth, provider);
        await saveUserData(result.user);
        showSuccess('Signed in with Google! 🎉');
        setTimeout(() => window.location.href = '/', 2000);
    } catch (error) {
        console.error('Google sign-in error:', error);
        showError(getErrorMessage(error));
        document.getElementById('googleBtn').disabled = false;
        document.getElementById('googleBtn').innerHTML = '<img src="https://img.icons8.com/color/48/google-logo.png" alt="Google"><span>Google</span>';
    }
};

// Apple Sign In
window.signInWithApple = async () => {
    try {
        const button = document.getElementById('appleBtn');
        button.disabled = true;
        button.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Apple';
        
        const provider = new OAuthProvider('apple.com');
        provider.addScope('email');
        provider.addScope('name');
        
        const result = await signInWithPopup(auth, provider);
        await saveUserData(result.user);
        showSuccess('Signed in with Apple! 🎉');
        setTimeout(() => window.location.href = '/', 2000);
    } catch (error) {
        console.error('Apple sign-in error:', error);
        showError(getErrorMessage(error));
        document.getElementById('appleBtn').disabled = false;
        document.getElementById('appleBtn').innerHTML = '<img src="https://img.icons8.com/ios-filled/50/mac-os.png" alt="Apple"><span>Apple</span>';
    }
};

// Handle password reset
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
        
        await sendPasswordResetEmail(auth, email);
        
        showSuccess('Password reset link sent! Please check your email');
        
        // Switch back to login form after 3 seconds
        setTimeout(() => {
            showLoginForm();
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

// Update sign out function
window.handleSignOut = async (e) => {
    e.preventDefault();
    const isSwitchAccount = e.target.classList.contains('login-another');
    
    try {
        await auth.signOut();
        localStorage.removeItem('user');
        
        // When switching accounts, keep cart but remove user data
        if (!isSwitchAccount) {
            localStorage.removeItem('cart');
        }
        
        // Show success message
        showSuccess(isSwitchAccount ? 'Switching accounts...' : 'Successfully signed out!');
        
        // Redirect after a short delay
        setTimeout(() => {
            window.location.href = isSwitchAccount 
                ? '/auth.html?switchAccount=true' 
                : '/auth.html?logout=true';
        }, 1500);
        
    } catch (error) {
        console.error('Sign out error:', error);
        showError('Error signing out. Please try again.');
    }
};

// Update the storage event listener
window.addEventListener('storage', (e) => {
    if (e.key === 'user') {
        if (!e.newValue) {
            // User was logged out in another tab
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

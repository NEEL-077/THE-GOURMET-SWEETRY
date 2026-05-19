import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js';
import { getAuth, setPersistence, browserLocalPersistence } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: "AIzaSyB541m8ZkQ6C9mGmQ63nCkYcw05QkcUXqU",
  authDomain: "thegourmetsweetry-01.firebaseapp.com",
  projectId: "thegourmetsweetry-01",
  storageBucket: "thegourmetsweetry-01.firebasestorage.app",
  messagingSenderId: "212042998783",
  appId: "1:212042998783:web:31c214003e922490323dca",
  measurementId: "G-YEFHEJSDFB"
};

const app = initializeApp(firebaseConfig);

// Initialize Auth with persistence
const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(err => {
  console.warn('Auth persistence warning:', err.code);
});

// Initialize Firestore with modern persistence API (not deprecated)
let db;
try {
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager()
    })
  });
} catch (error) {
  // Firestore already initialized or error
  if (error.code === 'failed-precondition') {
    console.warn('Firestore: Using in-memory cache (multiple tabs detected)');
  }
  // Import getFirestore for fallback
  import('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js').then(module => {
    db = module.getFirestore(app);
  });
}

// Configure auth state persistence and UI updates
auth.onAuthStateChanged((user) => {
  console.log('Auth state changed:', user ? 'User signed in' : 'User signed out');
  
  if (user) {
    // User is signed in - update localStorage and UI
    const userData = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || user.email.split('@')[0]
    };
    localStorage.setItem('user', JSON.stringify(userData));
    
    // Update UI if we're not on auth page
    if (window.location.pathname !== '/auth.html') {
      updateAuthUI();
    }
  } else {
    // User is signed out
    localStorage.removeItem('user');
    
    // Update UI if we're not on auth page
    if (window.location.pathname !== '/auth.html') {
      updateAuthUI();
      
      // Check if trying to access checkout
      const params = new URLSearchParams(window.location.search);
      if (params.get('showCart') === 'true') {
        localStorage.setItem('pendingCheckout', 'true');
        window.location.href = '/auth.html?redirect=checkout';
      }
    }
  }
});

// Global function to update auth UI
window.updateAuthUI = function() {
  const userData = localStorage.getItem('user');
  const loginButton = document.getElementById('loginButton');
  const userDropdown = document.getElementById('userDropdown');
  const userDisplayName = document.getElementById('userDisplayName');

  console.log('updateAuthUI called:', {
    hasUserData: !!userData,
    hasLoginButton: !!loginButton,
    hasUserDropdown: !!userDropdown,
    hasUserDisplayName: !!userDisplayName
  });

  if (userData && loginButton && userDropdown) {
    const user = JSON.parse(userData);
    
    // Hide login button and show user dropdown
    loginButton.classList.add('d-none');
    userDropdown.classList.remove('d-none');
    
    // Update user display name
    if (userDisplayName) {
      userDisplayName.textContent = user.displayName || user.email;
    }
    
    console.log('✅ UI updated for signed-in user:', user.displayName || user.email);
  } else if (loginButton && userDropdown) {
    // Show login button and hide user dropdown
    loginButton.classList.remove('d-none');
    userDropdown.classList.add('d-none');
    
    console.log('✅ UI updated for signed-out state');
  } else {
    console.warn('⚠️ Could not update UI - missing elements:', {
      loginButton: !!loginButton,
      userDropdown: !!userDropdown
    });
  }
};

export { auth, db };

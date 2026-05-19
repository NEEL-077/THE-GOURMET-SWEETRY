// ============================================
// FIRESTORE DEBUG HELPER
// ============================================
// Add this script to your HTML before other scripts to debug Firebase issues

// Enable detailed Firestore logging
import { enableLogging } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

export function enableFirestoreDebug() {
  // Enable detailed Firestore logging
  enableLogging(true);
  
  console.log('%c=== FIRESTORE DEBUG MODE ENABLED ===', 'color: blue; font-weight: bold;');
  console.log('%cAll Firestore operations will be logged to console', 'color: blue;');
  console.log('%cWhen you see errors, note the exact message above', 'color: blue;');
}

// Function to check Firestore connectivity
export async function checkFirestoreConnectivity(db) {
  try {
    console.log('%c=== CHECKING FIRESTORE CONNECTIVITY ===', 'color: orange; font-weight: bold;');
    
    const { writeBatch, collection, doc } = 
      await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js');
    
    // Try a test write
    console.log('Attempting test write to Firestore...');
    const batch = writeBatch(db);
    
    // This will fail if rules don't allow it, showing us the exact error
    const testRef = doc(collection(db, 'test_connection'), 'test_doc');
    batch.set(testRef, {
      timestamp: new Date().toISOString(),
      test: true
    });
    
    await batch.commit();
    console.log('%c✓ FIRESTORE WRITE SUCCESSFUL', 'color: green; font-weight: bold;');
    
    // Cleanup
    const { deleteDoc } = 
      await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js');
    await deleteDoc(testRef);
    
    return { success: true, message: 'Firestore is working correctly' };
  } catch (error) {
    console.error('%c✗ FIRESTORE ERROR', 'color: red; font-weight: bold;', error);
    return { 
      success: false, 
      message: error.message,
      code: error.code,
      details: error
    };
  }
}

// Function to diagnose authentication state
export async function checkAuthState(auth) {
  try {
    console.log('%c=== CHECKING AUTH STATE ===', 'color: purple; font-weight: bold;');
    
    const user = auth.currentUser;
    
    if (user) {
      console.log('%c✓ USER AUTHENTICATED', 'color: green; font-weight: bold;');
      console.log('UID:', user.uid);
      console.log('Email:', user.email);
      console.log('Display Name:', user.displayName);
      
      // Get ID token
      try {
        const token = await user.getIdToken();
        console.log('ID Token available:', !!token);
      } catch (err) {
        console.error('Error getting ID token:', err);
      }
      
      return { authenticated: true, user };
    } else {
      console.log('%c⚠ NO USER AUTHENTICATED', 'color: orange; font-weight: bold;');
      return { authenticated: false, user: null };
    }
  } catch (error) {
    console.error('Auth check error:', error);
    return { error: error.message };
  }
}

// Function to test specific Firestore operations
export async function testFirestoreOperation(db, operation) {
  try {
    console.log(`%c=== TESTING FIRESTORE OPERATION: ${operation.toUpperCase()} ===`, 'color: blue; font-weight: bold;');
    
    const { 
      collection, doc, getDoc, setDoc, updateDoc, deleteDoc, query, where, getDocs 
    } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js');
    
    switch (operation.toLowerCase()) {
      case 'read':
        console.log('Testing read operation...');
        const colRef = collection(db, 'users');
        const snapshot = await getDocs(colRef);
        console.log(`%c✓ READ SUCCESSFUL - Found ${snapshot.size} documents`, 'color: green;');
        return { success: true };
        
      case 'write':
        console.log('Testing write operation...');
        const testDoc = doc(collection(db, 'test_operations'), 'test_write');
        await setDoc(testDoc, {
          timestamp: new Date().toISOString(),
          operation: 'write_test'
        });
        console.log('%c✓ WRITE SUCCESSFUL', 'color: green;');
        
        // Cleanup
        await deleteDoc(testDoc);
        return { success: true };
        
      case 'update':
        console.log('Testing update operation...');
        const updateDoc_ = doc(collection(db, 'test_operations'), 'test_update');
        await setDoc(updateDoc_, { test: 'initial' });
        await updateDoc(updateDoc_, { test: 'updated' });
        console.log('%c✓ UPDATE SUCCESSFUL', 'color: green;');
        
        // Cleanup
        await deleteDoc(updateDoc_);
        return { success: true };
        
      default:
        return { success: false, message: 'Unknown operation' };
    }
  } catch (error) {
    console.error(`%c✗ OPERATION FAILED: ${error.code}`, 'color: red; font-weight: bold;');
    console.error('Message:', error.message);
    
    // Provide specific solutions
    const solutions = {
      'permission-denied': 'Check your Firestore security rules. The operation is not allowed.',
      'unauthenticated': 'User is not authenticated. Please login first.',
      'not-found': 'The document or collection does not exist.',
      'unavailable': 'Firestore service is temporarily unavailable. Try again later.',
      'resource-exhausted': 'You have exceeded Firestore quota. Check your billing.'
    };
    
    if (solutions[error.code]) {
      console.log('%c💡 SOLUTION:', 'color: yellow; font-weight: bold;', solutions[error.code]);
    }
    
    return { success: false, error: error.code, message: error.message };
  }
}

// Export all functions for easy access
export const FirestoreDebug = {
  enableDebug: enableFirestoreDebug,
  checkConnectivity: checkFirestoreConnectivity,
  checkAuth: checkAuthState,
  testOperation: testFirestoreOperation
};

import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";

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
const auth = getAuth(app);
const db = getFirestore(app);

// Optimize Firestore settings for better performance
db.settings({
  ignoreUndefinedProperties: true
});

// Enable offline persistence
import { enableIndexedDbPersistence } from "firebase/firestore";
enableIndexedDbPersistence(db).catch((err) => {
  if (err.code === 'failed-precondition') {
    console.warn('Multiple tabs open, persistence can only be enabled in one tab at a time.');
  } else if (err.code === 'unimplemented') {
    console.warn('The current browser does not support all of the features required to enable persistence');
  }
});

export { auth, db };

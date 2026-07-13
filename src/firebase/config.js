import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyB6m7U_qJPXNHzXOSA7NZX6GkD8e6Cceac",
  authDomain: "anandjewellers-f3e42.firebaseapp.com",
  projectId: "anandjewellers-f3e42",
  storageBucket: "anandjewellers-f3e42.firebasestorage.app",
  messagingSenderId: "353222795621",
  appId: "1:353222795621:web:ec943019cec4b6dea3c18c"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);

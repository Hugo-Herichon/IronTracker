// ===========================================================
// FIREBASE — Configuration et initialisation
// ===========================================================

var firebaseConfig = {
  apiKey: "AIzaSyD2kzxsXxdiL-5Ufy-_rhUx6Lx8dUJtTi8",
  authDomain: "irontracker-d9617.firebaseapp.com",
  projectId: "irontracker-d9617",
  storageBucket: "irontracker-d9617.firebasestorage.app",
  messagingSenderId: "769002235784",
  appId: "1:769002235784:web:86493ef034c195e5637c3d"
};

// Initialisation Firebase
firebase.initializeApp(firebaseConfig);

// Références globales
var auth = firebase.auth();
var db = firebase.firestore();

// Persistance offline : Firestore garde un cache local
db.enablePersistence({ synchronizeTabs: true })
  .then(function() { console.log('✅ Firestore offline persistence activée'); })
  .catch(function(err) {
    if (err.code === 'failed-precondition') {
      console.warn('⚠️ Persistance offline déjà active dans un autre onglet');
    } else if (err.code === 'unimplemented') {
      console.warn('⚠️ Navigateur ne supporte pas la persistance offline');
    }
  });

console.log('🔥 Firebase initialisé');

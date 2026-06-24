const firebaseConfig = {
  apiKey: "AIzaSyDogeaOCpr0IewcyFtUuFoF_TgN872GQn8",
  authDomain: "zvieraci-kraj.firebaseapp.com",
  databaseURL: "https://zvieraci-kraj-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "zvieraci-kraj",
  storageBucket: "zvieraci-kraj.firebasestorage.app",
  messagingSenderId: "111451277933",
  appId: "1:111451277933:web:1929e2eb44d20e297c0d64"
};

// Initialize Firebase using compat API
firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// Data constants
const TEAMS = [
  { id: "t1", name: "Žůžo", color: "ružová", cssColor: "#ff66b2" },
  { id: "t2", name: "Smurf", color: "modrá", cssColor: "#3399ff" },
  { id: "t3", name: "Grzogorz Brzszyszczykiewicz", color: "červená", cssColor: "#ff4d4d" },
  { id: "t4", name: "Body count sixtyseven", color: "zelená", cssColor: "#33cc33" },
  { id: "t5", name: "Panáčik", color: "žltá", cssColor: "#ffcc00" },
  { id: "t6", name: "BIBI", color: "oranžová", cssColor: "#ff9933" }
];

const STATIONS = [
  { id: 0, name: "Rieka", color: "modrá", cssColor: "#1e90ff" },
  { id: 1, name: "Lúka", color: "žltá", cssColor: "#ffd700" },
  { id: 2, name: "Strom", color: "zelená", cssColor: "#228b22" },
  { id: 3, name: "Peň", color: "hnedá", cssColor: "#8b4513" },
  { id: 4, name: "Skala", color: "sivá", cssColor: "#a9a9a9" },
  { id: 5, name: "Mesto", color: "červená", cssColor: "#dc143c" }
];

// Initialize database
async function initDB(forceReset = false) {
  const stateRef = db.ref('state');
  const snapshot = await stateRef.once('value');
  
  if (forceReset || !snapshot.exists() || !snapshot.val().initialized) {
    const initialState = {
      initialized: true,
      turnOrder: TEAMS.map(t => t.id),
      currentTurnIndex: 0,
      teams: {}
    };
    
    // Put everyone at station 0, 2, 4 initially (Rieka, Strom, Skala)
    TEAMS.forEach(t => {
      initialState.teams[t.id] = {
        name: t.name,
        color: t.color,
        cssColor: t.cssColor,
        positions: [0, 2, 4],
        score: 0
      };
    });
    
    await stateRef.set(initialState);
    console.log("Database initialized with positions [0, 2, 4]");
  }
}

window.initDB = initDB;
window.db = db;
window.TEAMS = TEAMS;
window.STATIONS = STATIONS;

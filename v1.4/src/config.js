// Public web config of the shared gzowos-games project. Everything Floofs stores lives under `floofs/`
// and is guarded by database rules. Set `firebase` to null to run without a server.
export const firebase = {
  apiKey: 'AIzaSyAaTuELH_mToxH3hRJ4WPIVTECSH7Z8-FY',
  authDomain: 'gzowos-games.firebaseapp.com',
  databaseURL: 'https://gzowos-games-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'gzowos-games',
  storageBucket: 'gzowos-games.firebasestorage.app',
  messagingSenderId: '658227201482',
  appId: '1:658227201482:web:627b44e3c4c2988bc4bb33',
};
export const ROOT = 'floofs';
export const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
export const ROOM_CAP = 10;

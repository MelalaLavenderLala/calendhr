// Firebase settings for sign-in and sync. With an empty apiKey the site runs without accounts
// (classes then stay in this browser only). These values are public by design: what protects
// your classes is the Firestore security rules, which let each account read only its own classes.
window.CALENDHR_FIREBASE = {
  apiKey: 'AIzaSyARV-g1ObhiaRciJMFDTksX6UIoaTM5-I4',
  authDomain: 'homeroom-b87a1.firebaseapp.com',
  projectId: 'homeroom-b87a1',
  appId: '1:284125379286:web:099ce953596eb4bd1e2777',
  // The owner's account id: only it sees the Dashboard button (the Firestore rules guard the numbers).
  ownerUid: 'e6QlAV9ZzkfybgP3yD24tQRZPrs2',
};

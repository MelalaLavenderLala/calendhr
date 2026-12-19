// Firebase settings for sign-in and sync. With an empty apiKey the site runs without accounts
// (classes then stay in this browser only). These values are public by design: what protects
// your classes is the Firestore security rules, which let each account read only its own classes.
window.CALENDHR_FIREBASE = {
  apiKey: 'AIzaSyARV-g1ObhiaRciJMFDTksX6UIoaTM5-I4',
  authDomain: 'homeroom-b87a1.firebaseapp.com',
  projectId: 'homeroom-b87a1',
  appId: '1:284125379286:web:099ce953596eb4bd1e2777',
  // The owner's account: this account id, or an account with a verified email whose SHA-256 is
  // ownerEmailHash (kept as a hash so the email isn't in this public file). The owner sees everything
  // on the Dashboard and picks the Devs and Mods there. The Firestore rules hold the same two values.
  ownerUid: 'e6QlAV9ZzkfybgP3yD24tQRZPrs2',
  ownerEmailHash: 'bf52d388b9e7429d9ea919030284678aed2e06fe9ed943b9916184f4c1a40327',
};

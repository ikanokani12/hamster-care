import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart' show defaultTargetPlatform, kIsWeb, TargetPlatform;

class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) return web;
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return android;
      case TargetPlatform.iOS:
        return ios;
      default:
        return web;
    }
  }

  static const FirebaseOptions web = FirebaseOptions(
    apiKey: 'AIzaSyCJBBvnpQpDS0cWb4vR-i3QRwUUZyKw8J0',
    appId: '1:3233497336:web:173c7b47f6c1250b64fb0d',
    messagingSenderId: '3233497336',
    projectId: 'hamster-care-b2975',
    authDomain: 'hamster-care-b2975.firebaseapp.com',
    storageBucket: 'hamster-care-b2975.firebasestorage.app',
    measurementId: 'G-SSH99H76B8',
  );

  static const FirebaseOptions android = FirebaseOptions(
    apiKey: 'AIzaSyCJBBvnpQpDS0cWb4vR-i3QRwUUZyKw8J0',
    appId: '1:3233497336:android:173c7b47f6c1250b64fb0d',
    messagingSenderId: '3233497336',
    projectId: 'hamster-care-b2975',
    storageBucket: 'hamster-care-b2975.firebasestorage.app',
  );

  static const FirebaseOptions ios = FirebaseOptions(
    apiKey: 'AIzaSyCJBBvnpQpDS0cWb4vR-i3QRwUUZyKw8J0',
    appId: '1:3233497336:ios:173c7b47f6c1250b64fb0d',
    messagingSenderId: '3233497336',
    projectId: 'hamster-care-b2975',
    storageBucket: 'hamster-care-b2975.firebasestorage.app',
    iosBundleId: 'com.example.hamsterCare',
  );
}

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import '../models/hamster.dart';
import '../models/care_record.dart';

class FirestoreService {
  static final FirestoreService _i = FirestoreService._();
  factory FirestoreService() => _i;
  FirestoreService._();

  final _db = FirebaseFirestore.instance;
  String get _uid => FirebaseAuth.instance.currentUser?.uid ?? '';

  DocumentReference get _userDoc => _db.collection('users').doc(_uid);
  CollectionReference get _hamsters => _userDoc.collection('hamsters');
  CollectionReference _care(String hid) => _hamsters.doc(hid).collection('care');

  Future<Hamster?> getHamster() async {
    final snap = await _hamsters.limit(1).get();
    if (snap.docs.isEmpty) return null;
    return Hamster.fromMap(snap.docs.first.data() as Map<String, dynamic>);
  }

  Stream<Hamster?> hamsterStream() {
    return _hamsters.limit(1).snapshots().map((snap) {
      if (snap.docs.isEmpty) return null;
      return Hamster.fromMap(snap.docs.first.data() as Map<String, dynamic>);
    });
  }

  Future<void> saveHamster(Hamster h) async {
    await _hamsters.doc(h.id).set(h.toMap());
  }

  Future<CareRecord?> getCareByDate(String hid, String dateKey) async {
    final snap = await _care(hid).where('dateKey', isEqualTo: dateKey).limit(1).get();
    if (snap.docs.isEmpty) return null;
    return CareRecord.fromMap(snap.docs.first.data() as Map<String, dynamic>);
  }

  Future<void> saveCare(String hid, CareRecord r) async {
    await _care(hid).doc(r.id).set(r.toMap());
  }

  Future<List<CareRecord>> getCareHistory(String hid) async {
    final snap = await _care(hid).orderBy('date', descending: true).limit(90).get();
    return snap.docs.map((d) => CareRecord.fromMap(d.data() as Map<String, dynamic>)).toList();
  }

  Future<int> countCareDays(String hid) async {
    final snap = await _care(hid).get();
    return snap.docs.length;
  }
}

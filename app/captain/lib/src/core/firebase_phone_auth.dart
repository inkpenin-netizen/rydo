import 'dart:async';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

String normalizeCaptainPhone(String phone) {
  final value = phone.replaceAll(RegExp(r'\s'), '');
  if (RegExp(r'^\d{10}$').hasMatch(value)) return '+91$value';
  if (!RegExp(r'^\+[1-9]\d{7,14}$').hasMatch(value)) {
    throw const FormatException('Enter your phone number with country code.');
  }
  return value;
}

class FirebasePhoneAuth {
  String? _phone;
  String? _verificationId;
  PhoneAuthCredential? _automaticCredential;
  ConfirmationResult? _webConfirmation;
  int _generation = 0;

  FirebaseAuth get _auth {
    if (Firebase.apps.isEmpty) {
      throw StateError('Firebase is not configured for this platform.');
    }
    return FirebaseAuth.instance;
  }

  Future<void> sendCode(String phone) async {
    final normalized = normalizeCaptainPhone(phone);
    final generation = ++_generation;
    _phone = null;
    _verificationId = null;
    _automaticCredential = null;
    _webConfirmation = null;
    if (kIsWeb) {
      final confirmation = await _auth.signInWithPhoneNumber(normalized);
      if (generation != _generation) return;
      _webConfirmation = confirmation;
      _phone = normalized;
      return;
    }
    final sent = Completer<void>();
    await _auth.verifyPhoneNumber(
      phoneNumber: normalized,
      verificationCompleted: (credential) {
        if (generation != _generation) return;
        _automaticCredential = credential;
        _phone = normalized;
        if (!sent.isCompleted) sent.complete();
      },
      verificationFailed: (error) {
        if (generation == _generation && !sent.isCompleted) {
          sent.completeError(error);
        }
      },
      codeSent: (id, _) {
        if (generation != _generation) return;
        _verificationId = id;
        _phone = normalized;
        if (!sent.isCompleted) sent.complete();
      },
      codeAutoRetrievalTimeout: (id) {
        if (generation != _generation) return;
        _verificationId = id;
      },
    );
    try {
      await sent.future.timeout(const Duration(seconds: 90));
    } on TimeoutException {
      if (generation == _generation) _generation++;
      rethrow;
    }
  }

  Future<String> verifyCode(String phone, String code) async {
    if (_phone != normalizeCaptainPhone(phone)) {
      throw StateError('Request a code for this phone number first.');
    }
    final UserCredential result;
    if (kIsWeb) {
      result = await _webConfirmation!.confirm(code);
    } else {
      final credential =
          _automaticCredential ??
          PhoneAuthProvider.credential(
            verificationId: _verificationId!,
            smsCode: code,
          );
      result = await _auth.signInWithCredential(credential);
    }
    final token = await result.user?.getIdToken(true);
    if (token == null) {
      throw StateError('Phone verification failed. Try again.');
    }
    return token;
  }
}

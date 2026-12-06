import 'dart:js_interop';

@JS('captainOpenGoogleMaps')
external bool _openGoogleMaps(String url);

@JS('captainOpenPhone')
external bool _openPhone(String phone);

Future<bool> launchPhoneDialer(String phone) async => _openPhone(phone);

Future<bool> launchGoogleMaps(String url) async => _openGoogleMaps(url);

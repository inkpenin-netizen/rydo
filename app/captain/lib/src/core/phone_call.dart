import 'google_maps_launcher.dart';

String? normalizedPhone(dynamic value) {
  final phone = '$value'.replaceAll(RegExp(r'[\s()\-]'), '');
  return RegExp(r'^\+?[0-9]{7,15}$').hasMatch(phone) ? phone : null;
}

Future<bool> openPhoneDialer(dynamic value) async {
  final phone = normalizedPhone(value);
  return phone != null && await launchPhoneDialer(phone);
}

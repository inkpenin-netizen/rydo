import 'package:flutter/services.dart';

const _channel = MethodChannel('com.rydo.captain/google_maps');

Future<bool> launchPhoneDialer(String phone) async {
  try {
    return await _channel.invokeMethod<bool>('openPhone', phone) ?? false;
  } on MissingPluginException {
    return false;
  } on PlatformException {
    return false;
  }
}

Future<bool> launchGoogleMaps(String url) async {
  try {
    return await _channel.invokeMethod<bool>('openDirections', url) ?? false;
  } on MissingPluginException {
    return false;
  } on PlatformException {
    return false;
  }
}

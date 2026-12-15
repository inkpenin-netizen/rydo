import 'dart:convert';
import 'dart:js_interop';
import 'dart:typed_data';

@JS('captainCapturePackagePhoto')
external JSPromise<JSString?> _capture();

Future<Uint8List?> capturePackagePhoto() async {
  final result = await _capture().toDart;
  if (result == null) return null;
  return base64Decode(result.toDart.split(',').last);
}

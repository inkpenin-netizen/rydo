import 'package:captain/src/core/media_access.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('recognizes denied and restricted photo/camera access', () {
    for (final code in [
      'photo_access_denied',
      'camera_access_denied',
      'camera_access_restricted',
      'permission_denied',
    ]) {
      expect(isMediaPermissionError(PlatformException(code: code)), isTrue);
    }
    expect(
      isMediaPermissionError(PlatformException(code: 'invalid_image')),
      isFalse,
    );
  });
  testWidgets('permission recovery opens settings without uploading', (
    tester,
  ) async {
    var opened = false;
    const channel = MethodChannel('flutter.baseflow.com/geolocator');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, (call) async {
          if (call.method == 'openAppSettings') opened = true;
          return true;
        });
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => TextButton(
            onPressed: () => showMediaAccessHelp(context),
            child: const Text('Choose photo'),
          ),
        ),
      ),
    );
    await tester.tap(find.text('Choose photo'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Open settings'));
    await tester.pumpAndSettle();
    expect(opened, isTrue);
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, null);
  });
}

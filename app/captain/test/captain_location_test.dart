import 'package:captain/src/core/captain_location.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const channel = MethodChannel('flutter.baseflow.com/geolocator');
  var enabled = true, permission = 2, requests = 0;
  var accuracy = 10.0;
  var age = 0;
  setUp(() {
    enabled = true;
    permission = 2;
    requests = 0;
    accuracy = 10;
    age = 0;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, (call) async {
          switch (call.method) {
            case 'isLocationServiceEnabled':
              return enabled;
            case 'checkPermission':
              return permission;
            case 'requestPermission':
              requests++;
              return 2;
            case 'getCurrentPosition':
              return {
                'latitude': 13.0,
                'longitude': 80.0,
                'accuracy': accuracy,
                'timestamp': DateTime.now()
                    .subtract(Duration(seconds: age))
                    .millisecondsSinceEpoch,
                'altitude': 0.0,
                'altitude_accuracy': 0.0,
                'heading': 0.0,
                'heading_accuracy': 0.0,
                'speed': 0.0,
                'speed_accuracy': 0.0,
              };
          }
          return null;
        });
  });
  tearDown(
    () => TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, null),
  );

  test('fresh accurate GPS is accepted', () async {
    expect((await readCaptainPosition()).latitude, 13);
  });
  test('background polling never opens the permission prompt', () async {
    permission = 0;
    await expectLater(readCaptainPosition(), throwsStateError);
    expect(requests, 0);
    await readCaptainPosition(requestPermission: true);
    expect(requests, 1);
  });
  test(
    'disabled, stale and inaccurate GPS cannot refresh dispatch location',
    () async {
      enabled = false;
      await expectLater(readCaptainPosition(), throwsStateError);
      enabled = true;
      age = 121;
      await expectLater(readCaptainPosition(), throwsStateError);
      age = 0;
      accuracy = 201;
      await expectLater(readCaptainPosition(), throwsStateError);
    },
  );
}
